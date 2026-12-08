from django.urls import path

from administration import structure, views

urlpatterns = [
    # comptes
    path('admin/comptes/', views.comptes),
    path('admin/comptes/<int:compte_id>/', views.maj_compte),  # PATCH + DELETE
    path('admin/comptes/<int:compte_id>/valider-enseignant/', views.valider_enseignant),
    # modérateurs
    path('admin/moderateurs/', views.moderateurs),
    path('admin/moderateurs/<int:utilisateur_id>/', views.revoquer_moderateur),
    # requêtes des modérateurs
    path('admin/requetes/', views.requetes),
    path('admin/requetes/<int:requete_id>/traiter/', views.traiter_requete),
    # documents (corbeille)
    path('admin/documents/', views.documents),
    path('admin/documents/<int:document_id>/supprimer/', views.supprimer_document),
    path('admin/documents/<int:document_id>/restaurer/', views.restaurer_document),
    # commentaires et signalements
    path('admin/commentaires/', views.commentaires),
    path('admin/commentaires/<int:commentaire_id>/masquer/', views.masquer_commentaire),
    path('admin/commentaires/<int:commentaire_id>/demasquer/', views.demasquer_commentaire),
    path('admin/commentaires/<int:commentaire_id>/', views.supprimer_commentaire),
    path('admin/signalements/', views.signalements),
    path('admin/signalements/<int:signalement_id>/traiter/', views.traiter_signalement),
    # structure académique
    path('admin/structure/departements/', structure.creer_departement),
    path('admin/structure/departements/<int:entite_id>/', structure.departement_detail),
    path('admin/structure/filieres/', structure.creer_filiere),
    path('admin/structure/filieres/<int:entite_id>/', structure.filiere_detail),
    path('admin/structure/promotions/', structure.creer_promotion),
    path('admin/structure/promotions/<int:entite_id>/', structure.promotion_detail),
    path('admin/structure/modules/', structure.creer_module),
    path('admin/structure/modules/<int:entite_id>/', structure.module_detail),
    path('admin/structure/types-documents/', structure.creer_type),
    path('admin/structure/types-documents/<int:entite_id>/', structure.type_detail),
    # journal
    path('admin/journal/', structure.journal),
]
