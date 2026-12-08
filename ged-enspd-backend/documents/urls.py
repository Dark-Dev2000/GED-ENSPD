from django.urls import path

from documents import views, views_moderation

urlpatterns = [
    path('documents/', views.documents_racine),
    path('documents/<int:document_id>/', views.detail_document),
    path('documents/<int:document_id>/versions/', views.nouvelle_version),
    path('documents/<int:document_id>/versions/<int:version_id>/restaurer/', views.restaurer_version),
    path('documents/<int:document_id>/versions/<int:version_id>/fichier/', views.fichier_version),
    path('documents/<int:document_id>/signaler/', views.signaler),
    path('documents/<int:document_id>/archiver/', views.archiver),
    path('documents/<int:document_id>/desarchiver/', views.desarchiver),
    path('documents/<int:document_id>/commentaires/', views.commentaires),
    # Modération
    path('moderation/utilisateurs/', views_moderation.utilisateurs),
    path('moderation/utilisateurs/<int:utilisateur_id>/avertir/', views_moderation.avertir),
    path('moderation/utilisateurs/<int:utilisateur_id>/suspendre/', views_moderation.suspendre),
    path('moderation/utilisateurs/<int:utilisateur_id>/reactiver/', views_moderation.reactiver),
    path('moderation/requetes/', views_moderation.requetes),
    path('moderation/documents/<int:document_id>/decision/', views_moderation.decision),
]
