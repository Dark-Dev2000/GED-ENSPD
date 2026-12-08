/** Structure académique : gestion des départements (avec chef), filières,
 * promotions, modules et types de documents (avec extensions autorisées). */

import { useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { apiReferentiels } from '../../api/referentiels'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Onglets, Tableau, Badge, EtatVide, Chargement, EtatErreur,
  Liste, Entree, Champ,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { Modale } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { LIBELLES_VISIBILITE, NIVEAUX, ANNEES_ACADEMIQUES } from '../../utils/formats'

const EXTENSIONS_DEFAUT = ['pdf', 'docx', 'pptx', 'xlsx', 'png', 'jpg']

function FormulaireEntite({ entite, donneesInitiales = {}, titre, surFermer, surSucces }) {
  const toast = useToast()
  const [donnees, setDonnees] = useState({ ...donneesInitiales })
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const maj = (cle, valeur) => setDonnees((d) => ({ ...d, [cle]: valeur }))

  const { data: departements } = useApi(() => apiReferentiels.departements(), [])
  const { data: filieres } = useApi(() => apiReferentiels.filieres(), [])
  const { data: utilisateurs } = useApi(
    () => (entite === 'departements' ? apiAdmin.comptes({ role: 'ENSEIGNANT', pageSize: 50 }) : Promise.resolve({ results: [] })),
    [entite]
  )

  const soumettre = async () => {
    setChargement(true)
    setErreur(null)
    try {
      if (donneesInitiales.id) {
        await apiAdmin.majStructure(entite, donneesInitiales.id, donnees)
        toast.succes('Modification enregistrée.')
      } else {
        await apiAdmin.creerStructure(entite, donnees)
        toast.succes('Élément créé.')
      }
      surSucces()
    } catch (e) {
      const erreurs = extraireErreur(e)
      setErreur(Object.entries(erreurs).filter(([c]) => c !== 'general').map(([c, m]) => `${c} : ${m}`).join(' ') || erreurs.general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert surFermer={surFermer} titre={titre}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {entite === 'departements' && (
          <>
            <Champ label="Code" obligatoire><Entree value={donnees.code || ''} onChange={(e) => maj('code', e.target.value)} placeholder="GIT" /></Champ>
            <Champ label="Nom" obligatoire><Entree value={donnees.nom || ''} onChange={(e) => maj('nom', e.target.value)} /></Champ>
            <Champ label="Chef de département" className="sm:col-span-2" aide="Facultatif : un enseignant en charge du département.">
              <Liste value={donnees.chefId || ''} onChange={(e) => maj('chefId', e.target.value || null)}>
                <option value="">Aucun chef désigné</option>
                {(utilisateurs?.results || []).map((u) => (
                  <option key={u.id} value={u.id}>{u.nomComplet} ({u.matricule})</option>
                ))}
              </Liste>
            </Champ>
          </>
        )}
        {entite === 'filieres' && (
          <>
            <Champ label="Code" obligatoire><Entree value={donnees.code || ''} onChange={(e) => maj('code', e.target.value)} placeholder="GL" /></Champ>
            <Champ label="Nom" obligatoire><Entree value={donnees.nom || ''} onChange={(e) => maj('nom', e.target.value)} placeholder="Génie Logiciel" /></Champ>
            <Champ label="Département" className="sm:col-span-2" aide="Sans département = filière de tronc commun (classes préparatoires).">
              <Liste value={donnees.departementId || ''} onChange={(e) => maj('departementId', e.target.value || null)}>
                <option value="">Tronc commun (aucun département)</option>
                {(departements?.results || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.nom}</option>
                ))}
              </Liste>
            </Champ>
          </>
        )}
        {entite === 'promotions' && (
          <>
            <Champ label="Filière" obligatoire>
              <Liste value={donnees.filiereId || ''} onChange={(e) => maj('filiereId', e.target.value)}>
                <option value="">Choisir…</option>
                {(filieres?.results || []).map((f) => (
                  <option key={f.id} value={f.id}>{f.code} — {f.nom}</option>
                ))}
              </Liste>
            </Champ>
            <Champ label="Niveau" obligatoire>
              <Liste value={donnees.niveau || ''} onChange={(e) => maj('niveau', e.target.value)}>
                <option value="">Choisir…</option>
                {NIVEAUX.map((n) => <option key={n.code} value={n.code}>{n.libelle}</option>)}
              </Liste>
            </Champ>
            <Champ label="Année académique" obligatoire className="sm:col-span-2">
              <Liste value={donnees.anneeAcademique || '2026-2027'} onChange={(e) => maj('anneeAcademique', e.target.value)}>
                {ANNEES_ACADEMIQUES.map((a) => <option key={a} value={a}>{a}</option>)}
              </Liste>
            </Champ>
          </>
        )}
        {entite === 'modules' && (
          <>
            <Champ label="Filière" obligatoire>
              <Liste value={donnees.filiereId || ''} onChange={(e) => maj('filiereId', e.target.value)}>
                <option value="">Choisir…</option>
                {(filieres?.results || []).map((f) => (
                  <option key={f.id} value={f.id}>{f.code} — {f.nom}</option>
                ))}
              </Liste>
            </Champ>
            <Champ label="Code" obligatoire><Entree value={donnees.code || ''} onChange={(e) => maj('code', e.target.value)} placeholder="BD" /></Champ>
            <Champ label="Intitulé" obligatoire className="sm:col-span-2">
              <Entree value={donnees.intitule || ''} onChange={(e) => maj('intitule', e.target.value)} placeholder="Bases de données" />
            </Champ>
          </>
        )}
        {entite === 'types-documents' && (
          <>
            <Champ label="Code" obligatoire><Entree value={donnees.code || ''} onChange={(e) => maj('code', e.target.value)} placeholder="COURS" /></Champ>
            <Champ label="Libellé" obligatoire><Entree value={donnees.libelle || ''} onChange={(e) => maj('libelle', e.target.value)} placeholder="Cours (polycopié)" /></Champ>
            <Champ label="Visibilité par défaut" className="sm:col-span-2" aide="Pré-sélectionnée au dépôt ; RESTREINT est réservé aux types sensibles (relevés de notes).">
              <Liste value={donnees.visibiliteDefaut || 'PUBLIC'} onChange={(e) => maj('visibiliteDefaut', e.target.value)}>
                {Object.entries(LIBELLES_VISIBILITE).map(([code, libelle]) => (
                  <option key={code} value={code}>{libelle}</option>
                ))}
              </Liste>
            </Champ>
            <Champ label="Extensions autorisées" className="sm:col-span-2" aide="Le dépôt refuse tout fichier dont l’extension n’est pas dans cette liste.">
              <div className="flex flex-wrap gap-3 pt-1">
                {EXTENSIONS_DEFAUT.map((ext) => (
                  <label key={ext} className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300 text-brand-700"
                      checked={(donnees.extensions || []).includes(ext)}
                      onChange={(e) => {
                        const actuelles = donnees.extensions || []
                        maj('extensions', e.target.checked ? [...actuelles, ext] : actuelles.filter((x) => x !== ext))
                      }}
                    />
                    .{ext}
                  </label>
                ))}
              </div>
            </Champ>
          </>
        )}
        {erreur && <p className="sm:col-span-2 text-xs font-medium text-red-700" role="alert">{erreur}</p>}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
        <Bouton onClick={soumettre} chargement={chargement}>{donneesInitiales.id ? 'Enregistrer' : 'Créer'}</Bouton>
      </div>
    </Modale>
  )
}

export default function StructureAcademique() {
  const toast = useToast()
  const [onglet, setOnglet] = useState('departements')
  const [formulaire, setFormulaire] = useState(null) // { entite, donnees, titre }
  const [suppression, setSuppression] = useState(null) // { entite, element }

  const rechargements = {
    departements: useApi(() => apiReferentiels.departements(), [onglet, formulaire, suppression]),
    filieres: useApi(() => apiReferentiels.filieres(), [onglet, formulaire, suppression]),
    promotions: useApi(() => apiReferentiels.promotions(), [onglet, formulaire, suppression]),
    modules: useApi(() => apiReferentiels.modules(), [onglet, formulaire, suppression]),
    types: useApi(() => apiReferentiels.typesDocuments(), [onglet, formulaire, suppression]),
  }

  const charger = () => {
    setFormulaire(null)
    setSuppression(null)
  }

  const supprimer = async () => {
    const { entite, element } = suppression
    try {
      await apiAdmin.supprimerStructure(entite, element.id)
      toast.succes('Élément supprimé.')
      charger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
      charger()
    }
  }

  const entites = {
    departements: rechargements.departements.data?.results || [],
    filieres: rechargements.filieres.data?.results || [],
    promotions: rechargements.promotions.data?.results || [],
    modules: rechargements.modules.data?.results || [],
    types: rechargements.types.data?.results || [],
  }
  const codesDepartements = new Map(entites.departements.map((d) => [d.id, d.code]))
  const codesFilieres = new Map(entites.filieres.map((f) => [f.id, `${f.code} — ${f.nom}`]))
  const chargementGlobal = Object.values(rechargements).some((r) => r.chargement)
  const erreurGlobale = Object.values(rechargements).find((r) => r.erreur)?.erreur

  const titres = {
    departements: 'Départements',
    filieres: 'Filières',
    promotions: 'Promotions',
    modules: 'Modules',
    types: 'Types de documents',
  }

  return (
    <div>
      <EnTetePage
        titre="Structure académique"
        description="Référentiels de la plateforme : ils alimentent le classement, les formulaires de dépôt et la recherche."
        actions={
          <Bouton onClick={() => setFormulaire({ entite: onglet, donnees: {}, titre: `Ajouter — ${titres[onglet]}` })}>
            <Plus className="h-4 w-4" />
            Ajouter
          </Bouton>
        }
      />

      <Onglets
        onglets={Object.entries(titres).map(([valeur, libelle]) => ({ valeur, libelle }))}
        actif={onglet}
        surChangement={setOnglet}
        className="mb-4"
      />

      {chargementGlobal ? (
        <Chargement texte="Chargement de la structure…" />
      ) : erreurGlobale ? (
        <EtatErreur message={extraireErreur(erreurGlobale).general} surReessayer={charger} />
      ) : (
        <>
          {onglet === 'departements' && (
            entites.departements.length === 0 ? <EtatVide titre="Aucun département" /> : (
              <Tableau entetes={['Code', 'Nom', 'Chef', 'Filières', 'Documents', 'Actions']}>
                {entites.departements.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">{d.code}</td>
                    <td data-label="Nom" className="px-4 py-3 text-sm text-slate-700">{d.nom}</td>
                    <td data-label="Chef" className="px-4 py-3 text-[13px] text-slate-600">{d.chef ? d.chef.nomComplet : '—'}</td>
                    <td data-label="Filières" className="px-4 py-3 text-[13px] text-slate-600">{d.nbFilieres}</td>
                    <td data-label="Documents" className="px-4 py-3 text-[13px] text-slate-600">{d.nbDocuments}</td>
                    <td data-label="Actions" className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <Bouton variante="secondaire" taille="sm" onClick={() => setFormulaire({ entite: 'departements', donnees: d, titre: `Modifier — ${d.code}` })}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Bouton>
                        <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression({ entite: 'departements', element: d })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Bouton>
                      </div>
                    </td>
                  </tr>
                ))}
              </Tableau>
            )
          )}
          {onglet === 'filieres' && (
            entites.filieres.length === 0 ? <EtatVide titre="Aucune filière" /> : (
              <Tableau entetes={['Code', 'Nom', 'Département', 'Promotions', 'Documents', 'Actions']}>
                {entites.filieres.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">{f.code}</td>
                    <td data-label="Nom" className="px-4 py-3 text-sm text-slate-700">{f.nom}</td>
                    <td data-label="Département" className="px-4 py-3 text-[13px] text-slate-600">{f.departementId ? codesDepartements.get(f.departementId) || f.departementId : <Badge variante="neutre">Tronc commun</Badge>}</td>
                    <td data-label="Promotions" className="px-4 py-3 text-[13px] text-slate-600">{f.nbPromotions}</td>
                    <td data-label="Documents" className="px-4 py-3 text-[13px] text-slate-600">{f.nbDocuments}</td>
                    <td data-label="Actions" className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <Bouton variante="secondaire" taille="sm" onClick={() => setFormulaire({ entite: 'filieres', donnees: f, titre: `Modifier — ${f.code}` })}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Bouton>
                        <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression({ entite: 'filieres', element: f })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Bouton>
                      </div>
                    </td>
                  </tr>
                ))}
              </Tableau>
            )
          )}
          {onglet === 'promotions' && (
            entites.promotions.length === 0 ? <EtatVide titre="Aucune promotion" /> : (
              <Tableau entetes={['Code', 'Filière (n°)', 'Année', 'Documents', 'Actions']}>
                {entites.promotions.slice(0, 60).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">{p.code}</td>
                    <td data-label="Filière" className="px-4 py-3 text-[13px] text-slate-600">{codesFilieres.get(p.filiereId) || p.filiereId}</td>
                    <td data-label="Année" className="px-4 py-3 text-[13px] text-slate-600">{p.anneeAcademique}</td>
                    <td data-label="Documents" className="px-4 py-3 text-[13px] text-slate-600">{p.nbDocuments}</td>
                    <td data-label="Actions" className="px-4 py-3">
                      <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression({ entite: 'promotions', element: p })}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Bouton>
                    </td>
                  </tr>
                ))}
              </Tableau>
            )
          )}
          {onglet === 'modules' && (
            entites.modules.length === 0 ? <EtatVide titre="Aucun module" /> : (
              <Tableau entetes={['Code', 'Intitulé', 'Filière (n°)', 'Documents', 'Actions']}>
                {entites.modules.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">{m.code}</td>
                    <td data-label="Intitulé" className="px-4 py-3 text-sm text-slate-700">{m.intitule}</td>
                    <td data-label="Filière" className="px-4 py-3 text-[13px] text-slate-600">{codesFilieres.get(m.filiereId) || m.filiereId}</td>
                    <td data-label="Documents" className="px-4 py-3 text-[13px] text-slate-600">{m.nbDocuments}</td>
                    <td data-label="Actions" className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression({ entite: 'modules', element: m })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Bouton>
                      </div>
                    </td>
                  </tr>
                ))}
              </Tableau>
            )
          )}
          {onglet === 'types' && (
            entites.types.length === 0 ? <EtatVide titre="Aucun type de document" /> : (
              <Tableau entetes={['Code', 'Libellé', 'Visibilité par défaut', 'Extensions', 'Documents', 'Actions']}>
                {entites.types.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-slate-700">{t.code}</td>
                    <td data-label="Libellé" className="px-4 py-3 text-sm text-slate-700">{t.libelle}</td>
                    <td data-label="Visibilité" className="px-4 py-3">
                      <Badge variante={t.visibiliteDefaut === 'RESTREINT' ? 'danger' : 'marque'}>{LIBELLES_VISIBILITE[t.visibiliteDefaut]}</Badge>
                    </td>
                    <td data-label="Extensions" className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {t.extensions.map((ext) => (
                          <span key={ext} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">.{ext}</span>
                        ))}
                      </div>
                    </td>
                    <td data-label="Documents" className="px-4 py-3 text-[13px] text-slate-600">{t.nbDocuments}</td>
                    <td data-label="Actions" className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <Bouton variante="secondaire" taille="sm" onClick={() => setFormulaire({ entite: 'types-documents', donnees: { ...t, extensions: [...t.extensions] }, titre: `Modifier — ${t.code}` })}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Bouton>
                        <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression({ entite: 'types-documents', element: t })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Bouton>
                      </div>
                    </td>
                  </tr>
                ))}
              </Tableau>
            )
          )}
        </>
      )}

      {formulaire && (
        <FormulaireEntite
          entite={formulaire.entite}
          donneesInitiales={formulaire.donnees}
          titre={formulaire.titre}
          surFermer={() => setFormulaire(null)}
          surSucces={charger}
        />
      )}

      <DialogueConfirmation
        ouvert={Boolean(suppression)}
        surFermer={() => setSuppression(null)}
        surConfirmer={supprimer}
        titre="Supprimer cet élément ?"
        message="La suppression est refusée si des documents, promotions ou comptes y sont encore rattachés."
        variante="danger"
        libelleConfirmation="Supprimer"
      />
    </div>
  )
}
