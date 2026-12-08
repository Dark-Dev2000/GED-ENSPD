from django.urls import path

from comptes import views

urlpatterns = [
    path('auth/inscription/', views.inscription),
    path('auth/connexion/', views.connexion),
    path('auth/rafraichir/', views.rafraichir),
    path('auth/mot-de-passe/oublie/', views.mot_de_passe_oublie),
    path('auth/mot-de-passe/reinitialiser/', views.mot_de_passe_reinitialiser),
    path('auth/changer-mot-de-passe/', views.changer_mot_de_passe),
    path('auth/profil/', views.profil),
]
