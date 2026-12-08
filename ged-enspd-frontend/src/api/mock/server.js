/**
 * Point d’entrée du serveur simulé : assemble les routes et les fait
 * correspondre aux requêtes Axios entrantes.
 */

import axios from 'axios'
import { chargerDb } from './db'
import { dormir, echec } from './helpers'
import routesAuth from './routes-auth'
import routesDocuments from './routes-documents'
import routesAdmin from './routes-admin'

const ROUTES = [...routesAuth, ...routesDocuments, ...routesAdmin]

export async function traiterRequete(config) {
  await dormir(110 + Math.random() * 160)

  const methode = String(config.method || 'get').toUpperCase()

  let uri
  try {
    uri = axios.getUri(config)
  } catch {
    uri = config.url
  }
  let chemin = String(uri)
  const origine = /^https?:\/\/[^/]+/.exec(chemin)
  if (origine) chemin = chemin.slice(origine[0].length)
  chemin = chemin.replace(/^\/api(?=\/|$)/, '')
  const [cheminNu, requete = ''] = chemin.split('?')
  const params = {}
  new URLSearchParams(requete).forEach((v, k) => {
    if (v !== undefined && v !== null && v !== '') params[k] = v
  })
  if (config.params && typeof config.params === 'object') {
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params[k] = v
    })
  }

  const db = chargerDb()
  for (const [methodeRoute, motif, handler] of ROUTES) {
    if (methodeRoute !== methode) continue
    const correspondance = motif.exec(cheminNu)
    if (correspondance) return handler(db, config, correspondance.slice(1), params)
  }
  echec(config, 404, { detail: `Ressource introuvable : ${methode} ${cheminNu}` })
}
