# Cinema Showtimes

## Installation

1. Utiliser Home Assistant 2026.12 ou plus récent.
2. Copier le dossier `custom_components/cinema_showtimes` dans `/config/custom_components/` pour obtenir `/config/custom_components/cinema_showtimes/manifest.json`.
3. Redémarrer Home Assistant et recharger la page du navigateur.
4. Ouvrir **Paramètres → Appareils et services → Ajouter une intégration → Cinema Showtimes**.

## Suivre des cinémas

Choisir **Autour du domicile**, **Ville ou code postal** ou **Nom du cinéma**. Cocher les salles voulues et valider. Chaque salle peut appartenir à une enseigne différente. Aucune clé API à saisir.

La recherche autour du domicile utilise le centre des communes françaises. Elle peut manquer une salle près d'une limite communale. Les coordonnées du domicile restent dans Home Assistant. Seuls les codes postaux recherchés sont transmis à AlloCiné. Au-delà de 60 codes, réduire le rayon ou rechercher une ville. La sélection indique le nom, la ville et le code postal.

Dans **Configurer**, choisir **Ajouter des cinémas** ou **Gérer mes cinémas**. Décocher les cinémas à retirer. Garder au moins une salle ou supprimer l'intégration. Les options générales permettent de désactiver Bobine et de régler la fréquence d'actualisation. Par défaut, les données sont récupérées toutes les heures.

## Tableau de bord

Ajouter la carte **Cinema Showtimes** ou **Cinema Showtimes Mini**. Les deux cartes sont enregistrées automatiquement. Par défaut, elles suivent tous les cinémas. Pour limiter une carte à certains cinémas, utiliser son éditeur visuel.

- Sélectionner un cinéma, puis un jour parmi les quatre proposés selon les données disponibles.
- Toucher le titre ou l'affiche pour consulter le synopsis et comparer les horaires dans les cinémas sélectionnés.
- Toucher une heure pour ouvrir la billetterie ou, à défaut, la page AlloCiné de la salle.
- Sur la mini, toucher l'un des trois films pour ouvrir sa fiche. Le bouton en haut à droite déplie la carte. Un clic ailleurs la replie.

Chaque cinéma dispose de cinq capteurs. Le nombre de films à l'affiche concerne la journée entière. Les séances restantes, le prochain film et sa prochaine séance évoluent chaque minute. Le dernier capteur affiche la dernière actualisation.

Les horaires utilisent l'heure de Paris. Les résultats dépendent des données publiées par AlloCiné. Bobine reçoit le centre de la commune du cinéma pour compléter les fiches par identifiant AlloCiné. Certaines notes, images ou bandes-annonces peuvent manquer. Le navigateur charge les affiches auprès de leurs hébergeurs. Ces interfaces publiques non officielles peuvent évoluer.
