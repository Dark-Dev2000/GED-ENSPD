"""Routage principal de l'API — toutes les routes vivent sous /api/."""
from django.urls import include, path

urlpatterns = [
    path('api/', include('comptes.urls')),
    path('api/', include('referentiels.urls')),
    path('api/', include('documents.urls')),
    path('api/', include('communication.urls')),
    path('api/', include('administration.urls')),
]
