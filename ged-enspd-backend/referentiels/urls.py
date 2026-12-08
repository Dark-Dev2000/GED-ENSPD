from django.urls import path

from referentiels import views

urlpatterns = [
    path('referentiels/departements/', views.departements),
    path('referentiels/filieres/', views.filieres),
    path('referentiels/promotions/', views.promotions),
    path('referentiels/modules/', views.modules),
    path('referentiels/types-documents/', views.types_documents),
    path('explorateur/compteurs/', views.explorateur_compteurs),
]
