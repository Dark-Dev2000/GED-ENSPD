from django.db import models


class JournalActivite(models.Model):
    """Journal d'audit : chaque action sensible est tracée (cahier des charges)."""

    action = models.CharField(max_length=64)
    utilisateur = models.ForeignKey(
        'comptes.Utilisateur', null=True, blank=True,
        on_delete=models.SET_NULL, related_name='entrees_journal',
    )
    cible_type = models.CharField(max_length=32, blank=True, default='')
    cible_id = models.PositiveIntegerField(null=True, blank=True)
    details = models.TextField(blank=True, default='')
    date = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date', '-id']
        verbose_name = 'Entrée de journal'
        verbose_name_plural = 'Journal d’activités'

    def __str__(self):
        return f'{self.date:%Y-%m-%d %H:%M} {self.action} ({self.cible_type} #{self.cible_id})'
