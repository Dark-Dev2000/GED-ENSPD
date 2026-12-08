from django.urls import path

from communication import views

urlpatterns = [
    path('annonces/', views.annonces),
    path('annonces/<int:annonce_id>/', views.supprimer_annonce),
    path('notifications/', views.notifications),
    path('notifications/tout-lu/', views.tout_marquer_lu),
    path('notifications/non-lues/compteur/', views.compteur_non_lues),
    path('notifications/<int:notification_id>/lue/', views.marquer_lue),
]
