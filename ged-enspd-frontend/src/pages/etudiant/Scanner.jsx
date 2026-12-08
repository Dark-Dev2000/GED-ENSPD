/** Scanner de documents : accès direct à la caméra DANS la page via
 * getUserMedia — sans ouvrir l'application appareil photo du téléphone ni
 * quitter la plateforme. L'utilisateur cadre son document dans le réticule,
 * capture, contrôle le résultat, peut faire reconnaître le texte de la page
 * (OCR intégré via tesseract.js — modèles français + anglais, chargés à la
 * demande puis mis en cache) puis envoie la photo vers le formulaire de
 * dépôt, accompagnée du texte reconnu. La caméra arrière est demandée en
 * priorité ; la lampe torche et la bascule avant/arrière sont proposées
 * quand l'appareil les supporte. */

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Camera, CheckCircle2, AlertCircle, RefreshCw, SwitchCamera, Zap, ZapOff,
  ArrowRight, Info, Loader2, ScanLine, ScanText, Maximize2, X,
} from 'lucide-react'
import { Carte, Bouton, EnTetePage, Chargement } from '../../components/common/ui'
import { nettoyerTexteOcr, estTexteUtilisable, decrireVolumeTexte } from '../../utils/ocr'

/** États de la caméra : demarrage (permission en cours), actif (flux affiché),
 * capture (photo prise, prévisualisée), refuse (permission refusée),
 * indisponible (pas de caméra, navigateur non compatible ou autre erreur). */
const ETATS = { DEMARRAGE: 'demarrage', ACTIF: 'actif', CAPTURE: 'capture', REFUSE: 'refuse', INDISPONIBLE: 'indisponible' }

/** États de l'OCR après capture : inactif (pas encore lancé), encours
 * (analyse avec progression), termine (texte exploitable, transmis au dépôt),
 * faible (peu de texte reconnu : photo floue ou illisible), echec (modèles
 * non chargés — hors ligne au premier usage). */
const OCR_ETATS = { INACTIF: 'inactif', ENCOURS: 'encours', TERMINE: 'termine', FAIBLE: 'faible', ECHEC: 'echec' }

function horodatageFichier() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `Scan-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}h${p(d.getMinutes())}`
}

export default function Scanner() {
  const navigate = useNavigate()
  const videoRef = useRef(null)
  const fluxRef = useRef(null)
  const [etat, setEtat] = useState(ETATS.DEMARRAGE)
  const [face, setFace] = useState('arriere') // caméra demandée : arrière (documents) ou avant
  const [flashDispo, setFlashDispo] = useState(false)
  const [flashActif, setFlashActif] = useState(false)
  const [capture, setCapture] = useState(null) // fichier image prêt pour le dépôt
  const [apercu, setApercu] = useState(null) // URL locale de prévisualisation
  const [ocrEtat, setOcrEtat] = useState(OCR_ETATS.INACTIF)
  const [ocrProgression, setOcrProgression] = useState(0)
  const [ocrTexte, setOcrTexte] = useState('') // texte reconnu, modifiable avant le dépôt
  const [agrandie, setAgrandie] = useState(false) // aperçu de la capture en plein écran

  /** Remet l'OCR à zéro (nouvelle capture ou reprise du flux). */
  const reinitialiserOcr = () => {
    setOcrEtat(OCR_ETATS.INACTIF)
    setOcrProgression(0)
    setOcrTexte('')
  }

  // Aperçu agrandi : fermeture au clavier (Échap), comme dans la Visionneuse
  useEffect(() => {
    if (!agrandie) return undefined
    const echap = (e) => {
      if (e.key === 'Escape') setAgrandie(false)
    }
    window.addEventListener('keydown', echap)
    return () => window.removeEventListener('keydown', echap)
  }, [agrandie])

  /** Reconnaissance de texte sur la capture : tesseract.js est chargé à la
   * demande (chunk séparé) et les modèles fra+eng sont téléchargés au premier
   * usage puis mis en cache par le navigateur. Le texte reste modifiable. */
  const lancerOcr = async () => {
    if (!capture) return
    setOcrEtat(OCR_ETATS.ENCOURS)
    setOcrProgression(0)
    try {
      const Tesseract = await import('tesseract.js')
      const resultat = await Tesseract.recognize(capture, 'fra+eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') setOcrProgression(Math.round(m.progress * 100))
        },
      })
      const texte = nettoyerTexteOcr(resultat.data.text)
      setOcrTexte(texte)
      setOcrEtat(estTexteUtilisable(texte) ? OCR_ETATS.TERMINE : OCR_ETATS.FAIBLE)
    } catch {
      setOcrEtat(OCR_ETATS.ECHEC)
    }
  }

  /** Coupe proprement le flux caméra (pistes arrêtées + référence vidée). */
  const arreterFlux = useCallback(() => {
    fluxRef.current?.getTracks().forEach((t) => t.stop())
    fluxRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  /** Démarre le flux caméra directement dans la page, sans quitter l'application. */
  const demarrer = useCallback(async (mode) => {
    setEtat(ETATS.DEMARRAGE)
    setFlashDispo(false)
    setFlashActif(false)
    arreterFlux()
    if (!navigator.mediaDevices?.getUserMedia) {
      setEtat(ETATS.INDISPONIBLE)
      return
    }
    try {
      const flux = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: mode === 'arriere' ? { ideal: 'environment' } : { ideal: 'user' },
          width: { ideal: 2560 },
          height: { ideal: 1440 },
        },
      })
      fluxRef.current = flux
      const piste = flux.getVideoTracks()[0]
      setFlashDispo(Boolean(piste?.getCapabilities?.().torch))
      setFace(mode)
      if (videoRef.current) {
        videoRef.current.srcObject = flux
        try { await videoRef.current.play() } catch { /* démarrage auto refusé : l'utilisateur tapera la vidéo */ }
      }
      setEtat(ETATS.ACTIF)
    } catch (e) {
      setEtat(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? ETATS.REFUSE : ETATS.INDISPONIBLE)
    }
  }, [arreterFlux])

  // Démarrage au montage + arrêt à la sortie de la page (libère la caméra)
  useEffect(() => {
    demarrer('arriere')
    return () => arreterFlux()
  }, [demarrer, arreterFlux])

  // URL de prévisualisation libérée à chaque remplacement / démontage
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu) }, [apercu])

  /** Bascule caméra avant / arrière en restant dans la page. */
  const changerFace = () => demarrer(face === 'arriere' ? 'avant' : 'arriere')

  /** Lampe torche si l'appareil la supporte (contrainte sur la piste vidéo). */
  const basculerFlash = async () => {
    const piste = fluxRef.current?.getVideoTracks()[0]
    if (!piste) return
    try {
      await piste.applyConstraints({ advanced: [{ torch: !flashActif }] })
      setFlashActif((f) => !f)
    } catch {
      setFlashDispo(false)
    }
  }

  /** Capture l'image courante de la vidéo vers un fichier JPEG (résolution
   * native du flux) et passe en prévisualisation — toujours dans la page. */
  const capturer = () => {
    const video = videoRef.current
    if (!video || video.readyState < 2 || !video.videoWidth) return
    const canevas = document.createElement('canvas')
    canevas.width = video.videoWidth
    canevas.height = video.videoHeight
    canevas.getContext('2d').drawImage(video, 0, 0)
    canevas.toBlob(
      (blob) => {
        if (!blob) return
        const fichier = new File([blob], `${horodatageFichier()}.jpg`, { type: 'image/jpeg' })
        if (apercu) URL.revokeObjectURL(apercu)
        setApercu(URL.createObjectURL(fichier))
        setCapture(fichier)
        reinitialiserOcr()
        setEtat(ETATS.CAPTURE)
      },
      'image/jpeg',
      0.92
    )
  }

  /** Reprise : retour au flux live sans re-demande de permission. */
  const reprendre = () => {
    setCapture(null)
    reinitialiserOcr()
    setEtat(fluxRef.current ? ETATS.ACTIF : ETATS.DEMARRAGE)
    if (!fluxRef.current) demarrer(face)
  }

  /** Envoi du scan vers le formulaire de dépôt (le fichier transite par l'état
   * de navigation, jamais par une URL publique). Le texte OCR reconnu accompagne
   * la photo uniquement s'il est exploitable — il préremplira la description. */
  const deposer = () => {
    if (!capture) return
    navigate('/depot', {
      state: {
        origine: 'SCAN',
        fichier: capture,
        texteOcr: ocrEtat === OCR_ETATS.TERMINE ? ocrTexte : '',
      },
    })
  }

  return (
    <div className="mx-auto max-w-2xl">
      <EnTetePage
        titre="Scanner un document"
        description="La caméra s'ouvre ici même : cadrez la page, capturez, vérifiez, puis déposez — sans quitter l'application."
      />

      <Carte className="overflow-hidden p-4 sm:p-5">
        {etat === ETATS.DEMARRAGE && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 py-10" role="status">
            <Loader2 className="h-8 w-8 animate-spin text-brand-700" aria-hidden="true" />
            <p className="text-sm text-slate-500">Activation de la caméra…</p>
            <p className="max-w-xs text-center text-xs text-slate-400">
              Votre navigateur va demander l'autorisation d'accéder à la caméra.
            </p>
          </div>
        )}

        {etat === ETATS.REFUSE && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-slate-800">Accès à la caméra refusé</p>
            <p className="max-w-sm text-[13px] leading-relaxed text-slate-500">
              Autorisez la caméra pour ce site dans les réglages du navigateur (icône cadenas dans la barre d'adresse),
              puis réessayez. Le scan reste possible sans quitter la page.
            </p>
            <Bouton onClick={() => demarrer(face)}>
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </Bouton>
          </div>
        )}

        {etat === ETATS.INDISPONIBLE && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Camera className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-slate-800">Caméra indisponible</p>
            <p className="max-w-sm text-[13px] leading-relaxed text-slate-500">
              Aucune caméra n'a été trouvée, ou le navigateur ne permet pas l'accès direct (contexte non sécurisé).
              Sur téléphone, ouvrez la plateforme en HTTPS ; sinon, importez directement un fichier depuis le dépôt.
            </p>
            <Bouton onClick={() => demarrer(face)}>
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </Bouton>
          </div>
        )}

        {(etat === ETATS.ACTIF || etat === ETATS.DEMARRAGE) && (
          <div>
            {/* Aperçu live : la vidéo reste dans la page (pas d'appareil photo natif) */}
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-slate-900 sm:aspect-video">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${face === 'avant' ? '-scale-x-100' : ''}`}
                aria-label="Aperçu de la caméra"
              />
              {/* Réticule de cadrage : quatre angles discrets */}
              <div className="pointer-events-none absolute inset-6 sm:inset-10" aria-hidden="true">
                <span className="absolute left-0 top-0 h-9 w-9 rounded-tl-lg border-l-2 border-t-2 border-white/90" />
                <span className="absolute right-0 top-0 h-9 w-9 rounded-tr-lg border-r-2 border-t-2 border-white/90" />
                <span className="absolute bottom-0 left-0 h-9 w-9 rounded-bl-lg border-b-2 border-l-2 border-white/90" />
                <span className="absolute bottom-0 right-0 h-9 w-9 rounded-br-lg border-b-2 border-r-2 border-white/90" />
              </div>
              {etat === ETATS.DEMARRAGE && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60">
                  <Loader2 className="h-7 w-7 animate-spin text-white" aria-hidden="true" />
                </div>
              )}
              <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-900/70 px-3 py-2 text-center text-[11px] font-medium text-white">
                Placez le document bien à plat, entier, dans le cadre
              </p>
            </div>

            {/* Commandes de capture */}
            <div className="mt-4 flex items-center justify-center gap-3">
              <BoutonIconeRond
                label={face === 'arriere' ? 'Passer à la caméra avant' : 'Revenir à la caméra arrière'}
                onClick={changerFace}
              >
                <SwitchCamera className="h-5 w-5" />
              </BoutonIconeRond>

              <button
                type="button"
                onClick={capturer}
                disabled={etat !== ETATS.ACTIF}
                className="group flex h-16 w-16 shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border-4 border-brand-800 bg-white text-brand-800 transition-colors hover:bg-brand-800 hover:text-white disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-300"
                aria-label="Capturer le document"
              >
                <Camera className="h-6 w-6" aria-hidden="true" />
              </button>

              <BoutonIconeRond
                label={flashActif ? 'Éteindre la lampe torche' : 'Allumer la lampe torche'}
                onClick={basculerFlash}
                desactive={!flashDispo}
              >
                {flashActif ? <Zap className="h-5 w-5" /> : <ZapOff className="h-5 w-5" />}
              </BoutonIconeRond>
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">
              La capture reste dans votre appareil jusqu'au dépôt — aucune image n'est envoyée sans votre action.
            </p>
          </div>
        )}

        {etat === ETATS.CAPTURE && capture && (
          <div>
            {/* Prévisualisation de la capture, encore dans la page */}
            <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              <img src={apercu} alt="Document capturé" className="max-h-96 w-full object-contain" />
              <span className="animer-battement absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Capture OK
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span className="truncate">{capture.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                <span>{(capture.size / (1024 * 1024)).toFixed(2)} Mo</span>
                <Bouton variante="fantome" taille="sm" onClick={() => setAgrandie(true)} title="Voir la capture en grand pour vérifier la lisibilité">
                  <Maximize2 className="h-3.5 w-3.5" />
                  Agrandir
                </Bouton>
              </span>
            </div>

            {/* OCR intégré : reconnaissance du texte de la capture, modifiable */}
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <ScanText className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  Reconnaissance de texte (OCR)
                </h3>
                <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-500">
                  français + anglais
                </span>
              </div>

              {ocrEtat === OCR_ETATS.INACTIF && (
                <div className="mt-3">
                  <Bouton variante="secondaire" onClick={lancerOcr}>
                    <ScanText className="h-4 w-4" />
                    Reconnaître le texte de la page
                  </Bouton>
                  <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
                    Extrait le texte de la capture pour préremplir la description du dépôt — le document scanné devient
                    trouvable par son contenu. Les modèles sont téléchargés au premier usage puis mis en cache sur l'appareil.
                  </p>
                </div>
              )}

              {ocrEtat === OCR_ETATS.ENCOURS && (
                <div className="mt-3" role="status">
                  <div className="flex items-center gap-2 text-[13px] text-slate-600">
                    <Loader2 className="h-4 w-4 animate-spin text-brand-700" aria-hidden="true" />
                    Analyse de l'image… {ocrProgression} %
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-brand-700 transition-all" style={{ width: `${Math.max(ocrProgression, 4)}%` }} />
                  </div>
                </div>
              )}

              {(ocrEtat === OCR_ETATS.TERMINE || ocrEtat === OCR_ETATS.FAIBLE) && (
                <div className="mt-3">
                  {ocrEtat === OCR_ETATS.FAIBLE && (
                    <p className="mb-2 flex items-start gap-1.5 text-[12px] font-medium text-amber-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Peu de texte reconnu : la photo est peut-être floue, tournée ou trop pâle. Reprenez la photo, ou corrigez le texte ci-dessous.
                    </p>
                  )}
                  <textarea
                    value={ocrTexte}
                    onChange={(e) => setOcrTexte(e.target.value)}
                    rows={5}
                    aria-label="Texte reconnu par l'OCR (modifiable)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-[12.5px] leading-relaxed text-slate-700 focus:border-brand-600 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 text-[12px] text-slate-500">
                      {decrireVolumeTexte(ocrTexte)} — le texte est modifiable et préremplira la description du dépôt.
                    </p>
                    <BoutonIconeRond label="Relancer la reconnaissance" onClick={lancerOcr}>
                      <RefreshCw className="h-4 w-4" />
                    </BoutonIconeRond>
                  </div>
                </div>
              )}

              {ocrEtat === OCR_ETATS.ECHEC && (
                <div className="mt-3">
                  <p className="flex items-start gap-1.5 text-[12px] font-medium text-amber-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Reconnaissance indisponible : les modèles OCR n'ont pas pu être chargés (connexion requise au premier
                    usage). Le scan reste utilisable tel quel, sans le texte.
                  </p>
                  <Bouton variante="fantome" taille="sm" onClick={lancerOcr} className="mt-1">
                    <RefreshCw className="h-3.5 w-3.5" />
                    Réessayer
                  </Bouton>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Bouton variante="secondaire" onClick={reprendre}>
                <RefreshCw className="h-4 w-4" />
                Reprendre la photo
              </Bouton>
              <Bouton onClick={deposer}>
                <ScanLine className="h-4 w-4" />
                Utiliser ce scan
                <ArrowRight className="h-4 w-4" />
              </Bouton>
            </div>
            <p className="mt-3 text-center text-xs text-slate-400 sm:text-right">
              Vous serez renvoyé vers le formulaire de dépôt avec la photo déjà attachée.
            </p>
          </div>
        )}
      </Carte>

      {/* Conseils de scan */}
      <Carte className="mt-5 p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Info className="h-4 w-4 text-slate-400" aria-hidden="true" />
          Pour un scan lisible
        </h2>
        <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-slate-600">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
            Posez la feuille à plat sur une surface sombre et uniforme ; évitez les ombres de votre main.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
            Cadrez la page entière dans les quatre angles du réticule, sans la couper.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
            La lampe torche (éclair) aide en salle peu éclairée — vérifiez qu'elle n'éblouit pas la feuille.
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" aria-hidden="true" />
            Vérifiez la prévisualisation avant d'envoyer : texte net, pas de flou de bougé.
          </li>
        </ul>
      </Carte>

      {/* Aperçu agrandi du résultat du scan : contrôle de lisibilité avant le dépôt */}
      {agrandie && capture && (
        <div
          className="fixed inset-0 z-[95] flex flex-col bg-slate-900/95 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Résultat du scan en grand"
          onClick={() => setAgrandie(false)}
        >
          <div className="flex items-center justify-between gap-3 pb-3">
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-100">
              {capture.name} — vérifiez la lisibilité avant de procéder au dépôt
            </p>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setAgrandie(false) }}
              aria-label="Fermer l'aperçu agrandi"
              title="Fermer (Échap)"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900/70 text-white transition-colors hover:bg-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img src={apercu} alt="Document capturé, en grand" className="max-h-full max-w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  )
}

/** Bouton rond secondaire pour les commandes caméra (bascule, flash). */
function BoutonIconeRond({ label, onClick, desactive = false, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={desactive}
      aria-label={label}
      title={label}
      className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  )
}
