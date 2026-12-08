"""Routage principal de l'API — toutes les routes vivent sous /api/."""
from django.http import JsonResponse
from django.urls import include, path


def sante(request):
    """Point de contrôle utilisé par les hébergeurs (Render health check, Docker, supervision)."""
    return JsonResponse({'statut': 'ok', 'service': 'La Ruche — GED ENSPD API'})


urlpatterns = [
    path('api/sante/', sante),
    path('api/', include('comptes.urls')),
    path('api/', include('referentiels.urls')),
    path('api/', include('documents.urls')),
    path('api/', include('communication.urls')),
    path('api/', include('administration.urls')),
]
