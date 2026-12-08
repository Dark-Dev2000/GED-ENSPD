"""Pagination conforme au contrat d'API : {count, next, previous, results}.

`next` et `previous` sont des numéros de page (entiers) — mêmes formes que le
serveur simulé du front. Taille de page : `pageSize` ou `page_size`, défaut 12,
plafond 50.
"""
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class PaginationStandard(PageNumberPagination):
    page_size = 12
    page_query_param = 'page'
    page_size_query_param = 'pageSize'
    max_page_size = 50

    def get_page_size(self, request):
        brut = request.query_params.get(self.page_size_query_param) \
            or request.query_params.get('page_size') \
            or self.page_size
        try:
            taille = int(str(brut))
        except (TypeError, ValueError):
            return self.page_size
        return max(1, min(50, taille))

    def get_paginated_response(self, data, extra=None):
        corps = {
            'count': self.page.paginator.count,
            'next': self.page.next_page_number() if self.page.has_next() else None,
            'previous': self.page.previous_page_number() if self.page.has_previous() else None,
            'results': data,
        }
        if extra:
            corps.update(extra)
        return Response(corps)
