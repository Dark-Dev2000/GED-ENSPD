/** Dépôt et indexation : import de fichier, création directe d’un document
 * texte, ou scan réalisé dans la page Scanner (caméra intégrée, sans ouvrir
 * l’appareil photo natif). Tout dépôt étudiant est soumis à la validation
 * d’un modérateur ; l’enseignant publie directement. */

import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Upload, FileText, Camera, CheckCircle2, Clock, ArrowRight, RefreshCw, ScanLine } from 'lucide-react'
import { Carte, Bouton, EnTetePage } from '../../components/common/ui'
import { FormulaireDepot } from '../../components/documents/FormulaireDepot'
import { useAuth } from '../../context/AuthContext'
import { BadgeStatut, BadgeVisibilite } from '../../components/common/ui'
import { LIBELLES_ROLES } from '../../utils/roles'

export default function Depot() {
  const { utilisateur } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // Scan arrivant de la page Scanner : le fichier (et le texte reconnu par
  // l'OCR) transitent par l'état de navigation (jamais par une URL publique)
  // puis l'état est purgé de l'historique pour éviter un ré-attachement au
  // rechargement.
  const [etatScanInitial] = useState(() => {
    const s = location.state
    return s?.origine === 'SCAN' && s?.fichier instanceof File
      ? { fichier: s.fichier, texteOcr: typeof s.texteOcr === 'string' ? s.texteOcr : '' }
      : null
  })
  const [mode, setMode] = useState('fichier')
  const [origine, setOrigine] = useState(etatScanInitial ? 'SCAN' : 'IMPORT')
  const [fichierScan, setFichierScan] = useState(etatScanInitial?.fichier || null)
  const [texteOcrScan] = useState(etatScanInitial?.texteOcr || '')
  const [depotReussi, setDepotReussi] = useState(null)

  useEffect(() => {
    if (etatScanInitial) navigate(location.pathname, { replace: true })
  }, [etatScanInitial, location.pathname, navigate])

  const enseignant = utilisateur.role === 'ENSEIGNANT'

  const retourDepot = () => {
    setDepotReussi(null)
    setFichierScan(null)
    setOrigine('IMPORT')
  }

  if (depotReussi) {
    const valide = depotReussi.statut === 'VALIDE'
    return (
      <div className="mx-auto max-w-2xl">
        <Carte className="p-8 text-center">
          {valide ? (
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
          ) : (
            <Clock className="mx-auto h-12 w-12 text-amber-600" aria-hidden="true" />
          )}
          <h1 className="mt-4 text-xl font-semibold text-slate-900">
            {valide ? 'Document publié' : 'Dépôt soumis au contrôle d’un modérateur'}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {valide
              ? 'Votre document est déjà accessible aux utilisateurs couverts par la visibilité choisie ; ils ont été notifiés.'
              : 'Votre document est dans la bannette de validation du périmètre concerné. Vous recevrez une notification dès qu’une décision sera prise.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <BadgeStatut statut={depotReussi.statut} />
            <BadgeVisibilite visibilite={depotReussi.visibilite} />
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to={`/documents/${depotReussi.id}`}>
              <Bouton variante="secondaire">
                Voir le document
                <ArrowRight className="h-4 w-4" />
              </Bouton>
            </Link>
            <Link to="/mes-documents">
              <Bouton variante="secondaire">Mes documents</Bouton>
            </Link>
            <Bouton onClick={retourDepot}>
              <RefreshCw className="h-4 w-4" />
              Déposer un autre
            </Bouton>
          </div>
        </Carte>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage
        titre="Dépôt et indexation"
        description={
          enseignant
            ? 'En tant qu’enseignant, votre document est publié directement avec un ciblage de diffusion (visibilité).'
            : 'Joignez un fichier, scannez-le depuis la page Scanner (caméra intégrée) ou rédigez directement — puis indexez pour rendre le document trouvable.'
        }
      />

      {!enseignant && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Tout dépôt étudiant passe par la validation d’un modérateur avant diffusion — c’est la règle retenue par l’enquête de besoins.</p>
        </div>
      )}

      {/* Choix du mode */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Bouton variante={mode === 'fichier' && origine === 'IMPORT' ? 'primaire' : 'secondaire'} onClick={() => { setMode('fichier'); setOrigine('IMPORT'); setFichierScan(null) }}>
          <Upload className="h-4 w-4" />
          Importer un fichier
        </Bouton>
        <Bouton variante={mode === 'texte' ? 'primaire' : 'secondaire'} onClick={() => { setMode('texte'); setFichierScan(null) }}>
          <FileText className="h-4 w-4" />
          Créer un document
        </Bouton>
        <Link
          to="/scanner"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          title="Ouvrir la page Scanner : la caméra s’ouvre dans la page, sans quitter l’application"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          Scanner un document
        </Link>
        {origine === 'SCAN' && fichierScan && (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-[13px] font-medium text-brand-800">
            <ScanLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Capture prête : {fichierScan.name}</span>
          </span>
        )}
      </div>

      <Carte className="p-5 sm:p-6">
        <FormulaireDepot
          key={`${mode}-${origine}-${fichierScan?.name || ''}`}
          mode={mode}
          fichierInitial={origine === 'SCAN' ? fichierScan : null}
          texteOcrInitial={origine === 'SCAN' ? texteOcrScan : ''}
          origine={origine}
          surSucces={setDepotReussi}
          surAnnuler={retourDepot}
        />
      </Carte>
    </div>
  )
}
