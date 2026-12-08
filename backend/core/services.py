"""Services transverses : traçage du journal et notifications."""
from communication.models import Notification
from core.models import JournalActivite
from core.utils import extrait


def journaliser(utilisateur_id, action, cible_type='', cible_id=None, details=''):
    JournalActivite.objects.create(
        utilisateur_id=utilisateur_id,
        action=action,
        cible_type=cible_type,
        cible_id=cible_id,
        details=details,
    )


def notifier(utilisateur_id, type_notification, titre, contenu, lien='/notifications'):
    Notification.objects.create(
        utilisateur_id=utilisateur_id,
        type=type_notification,
        titre=titre,
        contenu=extrait(contenu, 200),
        lien=lien or '/notifications',
        lu=False,
    )
