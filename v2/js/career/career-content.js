/* =========================================================================
   DARTS PRO v2 — Carrière : contenu statique (DP.CareerContent)
   Équipe Contenu & narration. Voir docs/CARRIERE-TECH.md (contrat jalon 1).

   Tout est FICTIF : pays réels, mais aucun joueur, tournoi, sponsor ou
   marque réels. Les 12 adversaires de la partie rapide (DP.AI.profiles)
   vivent aussi dans ce monde, avec des fiches cohérentes.
   ========================================================================= */
(function (DP) {
    'use strict';
    if (!DP) return;

    /* ---------------------------------------------------------------------
       PAYS — pastilles CSS (color = fond, color2 = liseré), pas d'emoji.
       demonym / demonymF : pour les gabarits (« le Néerlandais Vos »).
       --------------------------------------------------------------------- */
    const countries = [
        { code: 'FR',  name: 'France',          color: '#2b59c3', color2: '#e63946', region: 'EU_WEST',  demonym: 'Français',     demonymF: 'Française',     homeCity: 'Lyon',        cities: ['Lyon', 'Lille', 'Nantes', 'Bordeaux', 'Toulouse', 'Rennes', 'Marseille', 'Strasbourg'] },
        { code: 'BE',  name: 'Belgique',        color: '#f4c430', color2: '#d62828', region: 'EU_WEST',  demonym: 'Belge',        demonymF: 'Belge',         homeCity: 'Anvers',      cities: ['Anvers', 'Gand', 'Liège', 'Charleroi'] },
        { code: 'NL',  name: 'Pays-Bas',        color: '#f77f00', color2: '#1d3557', region: 'EU_WEST',  demonym: 'Néerlandais',  demonymF: 'Néerlandaise',  homeCity: 'Rotterdam',   cities: ['Rotterdam', 'Utrecht', 'Eindhoven', 'Groningue'] },
        { code: 'DE',  name: 'Allemagne',       color: '#1f1f1f', color2: '#f2c14e', region: 'EU_WEST',  demonym: 'Allemand',     demonymF: 'Allemande',     homeCity: 'Munich',      cities: ['Munich', 'Hambourg', 'Cologne', 'Leipzig', 'Dortmund'] },
        { code: 'AT',  name: 'Autriche',        color: '#c1121f', color2: '#ffffff', region: 'EU_WEST',  demonym: 'Autrichien',   demonymF: 'Autrichienne',  homeCity: 'Vienne',      cities: ['Vienne', 'Graz', 'Salzbourg'] },
        { code: 'CH',  name: 'Suisse',          color: '#d90429', color2: '#ffffff', region: 'EU_WEST',  demonym: 'Suisse',       demonymF: 'Suisse',        homeCity: 'Genève',      cities: ['Genève', 'Zurich', 'Bâle'] },
        { code: 'ES',  name: 'Espagne',         color: '#c8102e', color2: '#ffc72c', region: 'EU_WEST',  demonym: 'Espagnol',     demonymF: 'Espagnole',     homeCity: 'Madrid',      cities: ['Madrid', 'Valence', 'Séville', 'Bilbao'] },
        { code: 'PT',  name: 'Portugal',        color: '#046a38', color2: '#da291c', region: 'EU_WEST',  demonym: 'Portugais',    demonymF: 'Portugaise',    homeCity: 'Porto',       cities: ['Porto', 'Lisbonne', 'Braga'] },
        { code: 'IT',  name: 'Italie',          color: '#009246', color2: '#ce2b37', region: 'EU_WEST',  demonym: 'Italien',      demonymF: 'Italienne',     homeCity: 'Milan',       cities: ['Milan', 'Turin', 'Bologne', 'Naples'] },
        { code: 'ENG', name: 'Angleterre',      color: '#f8f9fa', color2: '#c8102e', region: 'UK_IE',    demonym: 'Anglais',      demonymF: 'Anglaise',      homeCity: 'Manchester',  cities: ['Manchester', 'Leeds', 'Bristol', 'Newcastle', 'Londres'] },
        { code: 'SCO', name: 'Écosse',          color: '#0065bd', color2: '#ffffff', region: 'UK_IE',    demonym: 'Écossais',     demonymF: 'Écossaise',     homeCity: 'Glasgow',     cities: ['Glasgow', 'Édimbourg', 'Aberdeen'] },
        { code: 'WAL', name: 'Pays de Galles',  color: '#00b140', color2: '#d30731', region: 'UK_IE',    demonym: 'Gallois',      demonymF: 'Galloise',      homeCity: 'Cardiff',     cities: ['Cardiff', 'Swansea'] },
        { code: 'NIR', name: 'Irlande du Nord', color: '#1e3a8a', color2: '#ffffff', region: 'UK_IE',    demonym: 'Nord-Irlandais', demonymF: 'Nord-Irlandaise', homeCity: 'Belfast', cities: ['Belfast', 'Derry'] },
        { code: 'IE',  name: 'Irlande',         color: '#169b62', color2: '#ff883e', region: 'UK_IE',    demonym: 'Irlandais',    demonymF: 'Irlandaise',    homeCity: 'Dublin',      cities: ['Dublin', 'Cork', 'Galway'] },
        { code: 'PL',  name: 'Pologne',         color: '#ffffff', color2: '#dc143c', region: 'EU_NE',    demonym: 'Polonais',     demonymF: 'Polonaise',     homeCity: 'Cracovie',    cities: ['Cracovie', 'Varsovie', 'Gdansk'] },
        { code: 'SE',  name: 'Suède',           color: '#006aa7', color2: '#fecc00', region: 'EU_NE',    demonym: 'Suédois',      demonymF: 'Suédoise',      homeCity: 'Göteborg',    cities: ['Göteborg', 'Stockholm', 'Malmö'] },
        { code: 'US',  name: 'États-Unis',      color: '#3c3b6e', color2: '#b22234', region: 'AMERICAS', demonym: 'Américain',    demonymF: 'Américaine',    homeCity: 'Philadelphie', cities: ['Philadelphie', 'Chicago', 'Las Vegas'] },
        { code: 'CA',  name: 'Canada',          color: '#d80621', color2: '#ffffff', region: 'AMERICAS', demonym: 'Canadien',     demonymF: 'Canadienne',    homeCity: 'Québec',      cities: ['Québec', 'Toronto', 'Halifax'] },
        { code: 'BR',  name: 'Brésil',          color: '#009c3b', color2: '#ffdf00', region: 'AMERICAS', demonym: 'Brésilien',    demonymF: 'Brésilienne',   homeCity: 'Curitiba',    cities: ['Curitiba', 'São Paulo', 'Recife'] },
        { code: 'AU',  name: 'Australie',       color: '#012169', color2: '#ffcd00', region: 'APAC',     demonym: 'Australien',   demonymF: 'Australienne',  homeCity: 'Perth',       cities: ['Perth', 'Brisbane', 'Adélaïde'] },
        { code: 'NZ',  name: 'Nouvelle-Zélande',color: '#00247d', color2: '#cc142b', region: 'APAC',     demonym: 'Néo-Zélandais', demonymF: 'Néo-Zélandaise', homeCity: 'Auckland', cities: ['Auckland', 'Wellington'] },
        { code: 'JP',  name: 'Japon',           color: '#ffffff', color2: '#bc002d', region: 'APAC',     demonym: 'Japonais',     demonymF: 'Japonaise',     homeCity: 'Osaka',       cities: ['Osaka', 'Tokyo', 'Sapporo'] },
        { code: 'ZA',  name: 'Afrique du Sud',  color: '#007749', color2: '#ffb81c', region: 'APAC',     demonym: 'Sud-Africain', demonymF: 'Sud-Africaine', homeCity: 'Durban',      cities: ['Durban', 'Le Cap', 'Pretoria'] }
    ];

    const regions = {
        EU_WEST: 'Europe de l’Ouest',
        UK_IE: 'Royaume-Uni & Irlande',
        EU_NE: 'Europe du Nord & de l’Est',
        AMERICAS: 'Amériques',
        APAC: 'Asie-Pacifique & Afrique'
    };

    /* ---------------------------------------------------------------------
       STYLES DE JEU (création, étape 2) — compétences de départ 35..50.
       aiStyle : style DP.AI équivalent (pour la simulation / Temps forts).
       --------------------------------------------------------------------- */
    const styles = [
        {
            id: 'scorer', label: 'Marqueur', aiStyle: 'scoreur', color: '#ef4444',
            tagline: 'Le T20 est ta maison.',
            desc: 'Tu fais tomber les gros scores en rafale et tu mets la pression dès la première volée. Les doubles, en revanche, il faudra les apprivoiser.',
            strengths: ['Grosses volées', '180 réguliers'], weaknesses: ['Finitions irrégulières'],
            skills: { scoring: 50, doubles: 37, rhythm: 42, nerve: 39, stamina: 43 }
        },
        {
            id: 'finisher', label: 'Finisseur', aiStyle: 'finisseur', color: '#22c55e',
            tagline: 'Laisse-moi un double, je m’occupe du reste.',
            desc: 'Ta moyenne ne fait peur à personne, mais dès qu’il reste un finish, tu deviens dangereux. Tu gagnes des legs que tu n’aurais pas dû gagner.',
            strengths: ['Doubles', 'Gros finishs'], weaknesses: ['Scoring modeste'],
            skills: { scoring: 38, doubles: 50, rhythm: 42, nerve: 43, stamina: 38 }
        },
        {
            id: 'metronome', label: 'Métronome', aiStyle: 'régulier', color: '#3b82f6',
            tagline: 'Même geste, même rythme, toute la soirée.',
            desc: 'Rien de spectaculaire : un geste propre qui ne se dérègle pas. Tu tiens la distance quand les autres s’effondrent au 9e leg.',
            strengths: ['Timing', 'Formats longs'], weaknesses: ['Peu de coups d’éclat'],
            skills: { scoring: 41, doubles: 40, rhythm: 49, nerve: 37, stamina: 48 }
        },
        {
            id: 'iceman', label: 'Tête froide', aiStyle: 'régulier', color: '#a5b4fc',
            tagline: 'Match dart ? Même pas mal.',
            desc: 'La pression glisse sur toi. À 4-1 contre toi, tu restes de marbre et tu rentres le double qui compte. Le reste du jeu doit encore suivre.',
            strengths: ['Sang-froid', 'Belles'], weaknesses: ['Démarrages lents'],
            skills: { scoring: 40, doubles: 42, rhythm: 40, nerve: 50, stamina: 40 }
        }
    ];

    /* ---------------------------------------------------------------------
       ORIGINES (création, étape 3)
       --------------------------------------------------------------------- */
    const origins = [
        {
            id: 'pub_kid', label: 'Enfant du bar',
            tagline: 'Tu as appris à compter avant de savoir lire, devant la cible du Zinc.',
            desc: 'Tout le quartier te connaît. Tu as joué des milliers de legs contre des habitués qui ne te faisaient aucun cadeau : la pression d’une salle bruyante ne t’impressionne pas.',
            skillBonus: { nerve: 3, scoring: 1 }, money: 180, fame: 8, startConfidence: 55, job: null
        },
        {
            id: 'club', label: 'Club fédéral',
            tagline: 'Formé au club, avec un vrai entraîneur et des séances chronométrées.',
            desc: 'Ton geste est propre et ton rythme travaillé. Moins de copains au comptoir, mais une base technique solide et un petit pécule de tes années de compétition jeune.',
            skillBonus: { rhythm: 4, doubles: 2 }, money: 260, fame: 3, startConfidence: 50, job: null
        },
        {
            id: 'self_taught', label: 'Autodidacte',
            tagline: 'Une cible dans le garage, trois fléchettes, et des soirées entières.',
            desc: 'Personne ne t’a rien appris : tu as tout trouvé par toi-même, après le boulot. Tu gardes ton emploi à mi-temps au départ (petit revenu chaque semaine) et tu ne lâches jamais rien.',
            skillBonus: { stamina: 4, scoring: 2 }, money: 120, fame: 0, startConfidence: 45, job: { weeklyPay: 60, label: 'Mi-temps à l’entrepôt' }
        }
    ];

    /* Suggestions de surnoms pour l'écran de création. */
    const nicknames = [
        'Le Phare', 'La Flèche', 'Le Sniper', 'L’Éclair', 'Le Renard', 'La Machine', 'Le Chat',
        'Tonnerre', 'Le Pilote', 'Le Météore', 'Le Faucon', 'Double Top', 'Le Laser', 'La Fusée',
        'Le Boss', 'Le Funambule', 'L’Artiste', 'Le Moine', 'La Panthère', 'Le Volcan',
        'Le Chirurgien', 'Le Magicien', 'Le Requin', 'Le Glaçon', 'Le Cadet', 'Le Métro'
    ];

    /* ---------------------------------------------------------------------
       RÉSERVOIRS DE NOMS (joueurs générés pour remplir les tableaux).
       Associations vérifiées pour éviter les homonymes de vrais joueurs.
       --------------------------------------------------------------------- */
    const namePools = {
        FR:  { first: ['Julien', 'Mathieu', 'Romain', 'Kévin', 'Nicolas', 'Florian', 'Yannick', 'Cédric', 'Jérémy', 'Laurent', 'Camille', 'Sonia', 'Bastien', 'Anthony', 'Mehdi', 'Loïc', 'Pauline', 'Fabien'],
               last:  ['Garnier', 'Rouvière', 'Lefèvre', 'Barbier', 'Chevallier', 'Perrot', 'Mallet', 'Bouvier', 'Collin', 'Renaud', 'Ferrandi', 'Ollivier', 'Gaillard', 'Carré', 'Brunet', 'Tessier', 'Delmas', 'Pichon'] },
        BE:  { first: ['Jens', 'Pieter', 'Wout', 'Bram', 'Tom', 'Kevin', 'Sander', 'Glenn', 'Nathalie', 'Jelle', 'Maxime', 'Arnaud'],
               last:  ['Peeters', 'Janssens', 'Maes', 'Claes', 'Goossens', 'Wouters', 'Dubois', 'Lambrecht', 'Verstraete', 'Mertens', 'Willems', 'Dumont'] },
        NL:  { first: ['Joost', 'Thijs', 'Ruud', 'Bas', 'Sven', 'Niels', 'Freek', 'Daan', 'Wessel', 'Mieke', 'Gijs', 'Joris'],
               last:  ['Bakker', 'Visser', 'Smit', 'Mulder', 'Bos', 'Dekker', 'Kuipers', 'Brouwer', 'Hoekstra', 'Vermeulen', 'Prins', 'Dijkman'] },
        DE:  { first: ['Lukas', 'Jonas', 'Felix', 'Tobias', 'Markus', 'Stefan', 'Moritz', 'Jannik', 'Sabine', 'Dennis', 'Kai', 'Benedikt'],
               last:  ['Becker', 'Hoffmann', 'Krause', 'Lehmann', 'Brandt', 'Vogt', 'Kessler', 'Winkler', 'Seidel', 'Lorenz', 'Hartung', 'Ostermann'] },
        AT:  { first: ['Florian', 'Lukas', 'Raphael', 'Matthias', 'Bernhard', 'Elias', 'Dominik', 'Verena'],
               last:  ['Gruber', 'Huber', 'Pichler', 'Moser', 'Steiner', 'Hofer', 'Leitner', 'Ebner'] },
        CH:  { first: ['Reto', 'Urs', 'Beat', 'Luca', 'Nicolas', 'Fabian', 'Silvan', 'Corinne'],
               last:  ['Ammann', 'Brunner', 'Keller', 'Baumann', 'Frei', 'Zbinden', 'Rochat', 'Gerber'] },
        ES:  { first: ['Javier', 'Sergio', 'Álvaro', 'Iker', 'Raúl', 'Diego', 'Pablo', 'Lucía', 'Adrián', 'Marcos'],
               last:  ['Ortega', 'Navarro', 'Romero', 'Iglesias', 'Castillo', 'Vidal', 'Serrano', 'Molina', 'Herrera', 'Cabrera'] },
        PT:  { first: ['João', 'Tiago', 'Rui', 'Nuno', 'Bruno', 'Duarte', 'Gonçalo', 'Inês'],
               last:  ['Pereira', 'Carvalho', 'Moura', 'Teixeira', 'Lopes', 'Antunes', 'Pinto', 'Marques'] },
        IT:  { first: ['Matteo', 'Luca', 'Davide', 'Andrea', 'Simone', 'Federico', 'Giulia', 'Paolo', 'Stefano'],
               last:  ['Ricci', 'Colombo', 'Greco', 'Marino', 'Galli', 'Conti', 'Mancini', 'Rinaldi', 'Fabbri'] },
        ENG: { first: ['Callum', 'Jamie', 'Liam', 'Dean', 'Craig', 'Lewis', 'Harvey', 'Shaun', 'Gemma', 'Darren', 'Tyler', 'Kieran', 'Stacey', 'Wayne'],
               last:  ['Pickering', 'Oakes', 'Hollins', 'Bramwell', 'Fenwick', 'Marsden', 'Thwaite', 'Ackroyd', 'Pennock', 'Whitfield', 'Halliday', 'Crowther', 'Lumb', 'Royle'] },
        SCO: { first: ['Ewan', 'Fraser', 'Alasdair', 'Callum', 'Rory', 'Hamish', 'Kirsty', 'Gregor', 'Lachlan'],
               last:  ['MacLeod', 'Lennox', 'Kerr', 'Buchanan', 'Drummond', 'MacKenzie', 'Sinclair', 'Munro', 'Galbraith'] },
        WAL: { first: ['Rhys', 'Owain', 'Dafydd', 'Gethin', 'Iwan', 'Carys', 'Emyr', 'Huw'],
               last:  ['Llewellyn', 'Pemberton', 'Bevan', 'Prosser', 'Vaughan', 'Rowlands', 'Pugh', 'Meredith'] },
        NIR: { first: ['Niall', 'Ciaran', 'Declan', 'Ronan', 'Shauna', 'Padraig', 'Conal'],
               last:  ['Brodie', 'McCann', 'Quigley', 'Doherty', 'McAuley', 'Hagan', 'Rafferty'] },
        IE:  { first: ['Cian', 'Oisín', 'Seán', 'Darragh', 'Fionn', 'Aoife', 'Ciara', 'Eoin', 'Tadhg'],
               last:  ['Gallagher', 'Moloney', 'Fitzgerald', 'Byrne', 'Kavanagh', 'Brennagh', 'Lynch', 'Dunne', 'Tierney'] },
        PL:  { first: ['Tomasz', 'Jakub', 'Mateusz', 'Kacper', 'Paweł', 'Bartek', 'Agnieszka', 'Szymon'],
               last:  ['Wierzbicki', 'Nowicki', 'Zieliński', 'Kaczmarek', 'Pawlak', 'Sikora', 'Wróbel', 'Majewski'] },
        SE:  { first: ['Mats', 'Stellan', 'Mikael', 'Johan', 'Erik', 'Linnea', 'Oskar', 'Viktor'],
               last:  ['Nyberg', 'Sjöberg', 'Lundgren', 'Holmqvist', 'Engström', 'Berglund', 'Forsberg', 'Åkesson'] },
        US:  { first: ['Dwayne', 'Tyler', 'Cody', 'Brandon', 'Marcus', 'Kayla', 'Jared', 'Travis'],
               last:  ['Kessler', 'Holloway', 'Bridges', 'McAllister', 'Dunbar', 'Whitaker', 'Pruitt', 'Calloway'] },
        CA:  { first: ['Marc-André', 'Étienne', 'Jordan', 'Kyle', 'Mathis', 'Josée', 'Brett'],
               last:  ['Thibodeau', 'Gagnon', 'Bouchard', 'Pelletier', 'MacIsaac', 'Côté', 'Lavoie'] },
        BR:  { first: ['Thiago', 'Rafael', 'Lucas', 'Caio', 'Felipe', 'Gustavo', 'Bianca'],
               last:  ['Ramalho', 'Barbosa', 'Nogueira', 'Cavalcanti', 'Rezende', 'Azevedo', 'Peixoto'] },
        AU:  { first: ['Jarrah', 'Brodie', 'Mitch', 'Lachie', 'Hayden', 'Kylie', 'Corey', 'Jake'],
               last:  ['Quinlan', 'Mackintosh', 'Hargreaves', 'Pemberton', 'Doolan', 'Tregear', 'Kearney', 'Fairweather'] },
        NZ:  { first: ['Tane', 'Nikau', 'Logan', 'Hemi', 'Aroha', 'Blake'],
               last:  ['Whitcombe', 'Tipene', 'Rangi', 'Harcourt', 'McGlashan', 'Paewai'] },
        JP:  { first: ['Yuki', 'Haruto', 'Kenji', 'Sota', 'Riku', 'Aiko', 'Daichi', 'Ren'],
               last:  ['Tanabe', 'Kisaragi', 'Arakawa', 'Hoshino', 'Kurosawa', 'Matsuda', 'Okabe', 'Shimizu'] },
        ZA:  { first: ['Kobus', 'Thabo', 'Pieter', 'Riaan', 'Sipho', 'Werner', 'Lindiwe'],
               last:  ['Venter', 'Botha', 'Nkosi', 'Pretorius', 'Mokoena', 'Steyn', 'Coetzee'] }
    };

    /* ---------------------------------------------------------------------
       JOUEURS FICTIFS (ProSeed)
       style : styles DP.AI ; personality : cold | showman | gentleman | brash
       role (optionnel) : rôle narratif ; trajectory : rising | peak | declining
       --------------------------------------------------------------------- */
    function P(id, firstName, lastName, nickname, country, age, gender, style, avg, checkoutPct, clutch, tier, personality, trajectory, color, bio, role) {
        const o = { id, firstName, lastName, nickname, country, age, gender, style, avg, checkoutPct, clutch, tier, personality, trajectory, color, bio };
        if (role) o.role = role;
        return o;
    }

    const pros = [
        /* ===== Série Atlas : le haut du panier (top 16 : 95-105) ===== */
        P('rourke', 'Declan', 'Rourke', 'L’Horloger', 'IE', 34, 'm', 'régulier', 104, 45, 92, 'pro', 'cold', 'peak', '#0f766e',
          'N°1 mondial depuis trois saisons. Il ne sourit pas, ne célèbre pas, ne rate pas. Les autres pros disent qu’on entend le tic-tac quand il est au pas de tir.', 'number1'),
        P('lindqvist', 'Mats', 'Lindqvist', 'Le Roi du Nord', 'SE', 36, 'm', 'régulier', 102, 42, 88, 'pro', 'gentleman', 'peak', '#a78bfa',
          'Champion du monde en titre, il a battu Rourke en finale au terme d’une belle irrespirable. Serre la main de chaque adversaire, même après une raclée.', 'champion'),
        P('tanabe', 'Yuki', 'Tanabe', 'Shōgun', 'JP', 31, 'm', 'finisseur', 99, 46, 90, 'pro', 'cold', 'peak', '#f43f5e',
          'Calme absolu, regard fixe : chaque double est une formalité. Il s’entraîne six heures par jour et répond aux interviews en une phrase.'),
        P('hagedoorn', 'Joost', 'Hagedoorn', 'Le Moulin', 'NL', 29, 'm', 'scoreur', 99, 41, 78, 'pro', 'brash', 'peak', '#f97316',
          'Il fait tourner les 180 comme d’autres brassent de l’air. Grande gueule assumée, il a promis le titre mondial « avant ses 30 ans ». Plus qu’un an.'),
        P('ehrenreich', 'Lukas', 'Ehrenreich', 'Le Kaiser', 'DE', 31, 'm', 'régulier', 97, 40, 84, 'pro', 'cold', 'peak', '#334155',
          'Dix ans de circuit sans une seule saison ratée. Pas d’éclats, pas de scandales, juste des quarts de finale en série et un public allemand qui chante son nom.'),
        P('mactavish', 'Ewan', 'MacTavish', 'Le Highlander', 'SCO', 33, 'm', 'nerveux', 97, 38, 52, 'pro', 'gentleman', 'peak', '#3b82f6',
          'Un talent immense qui se crispe parfois sur la fléchette décisive. Quand il est libéré, personne ne lui résiste. Quand il doute, tout le monde le sait.'),
        P('berrocal', 'Ignacio', 'Berrocal', 'El Torero', 'ES', 30, 'm', 'showman', 96, 39, 74, 'pro', 'showman', 'peak', '#dc2626',
          'Entrée en cape rouge, salut au public à chaque 180, finitions au bull quand ce n’est pas nécessaire. Le public espagnol a découvert les fléchettes grâce à lui.'),
        P('brandtner', 'Oskar', 'Brandtner', 'Le Glacier', 'AT', 38, 'm', 'régulier', 96, 41, 86, 'pro', 'cold', 'peak', '#93c5fd',
          'Ancien moniteur de ski, il lance avec la même lenteur qu’il descendait les pistes : sans jamais tomber. Déteste les matchs rapides.'),
        P('featherby', 'Callum', 'Featherby', 'Le Facteur', 'ENG', 41, 'm', 'scoreur', 96, 40, 80, 'pro', 'gentleman', 'peak', '#b91c1c',
          'Il a distribué le courrier pendant quinze ans avant de passer pro. Il passe toujours deux fois, et la deuxième fois, il délivre.'),
        P('wierzbicki', 'Tomasz', 'Wierzbicki', 'Le Bûcheron', 'PL', 35, 'm', 'scoreur', 95, 39, 76, 'pro', 'gentleman', 'peak', '#a16207',
          'Avant-bras de forestier et lancer en coup de hache. Le premier Polonais à avoir atteint une demi-finale mondiale. Pays entier derrière lui.'),
        P('pemberton', 'Rhys', 'Pemberton', 'Le Dragon', 'WAL', 32, 'm', 'finisseur', 95, 44, 82, 'pro', 'brash', 'peak', '#16a34a',
          'Ancien joueur de rugby reconverti, il fête chaque finish comme un essai. Adore le public hostile : « Plus ils sifflent, mieux je vise. »'),
        P('vos', 'Hendrik', 'Vos', 'Le Bulldozer', 'NL', 47, 'm', 'scoreur', 94, 38, 88, 'pro', 'gentleman', 'declining', '#ea580c',
          'Cinq fois champion du monde. Le bras est plus lourd qu’avant, le regard toujours aussi noir. Chaque saison, on annonce sa retraite ; chaque saison, il revient.', 'legend'),
        P('brodie', 'Niall', 'Brodie', 'Le Corbeau', 'NIR', 34, 'm', 'finisseur', 93, 45, 84, 'pro', 'cold', 'peak', '#1e293b',
          'Tout en noir, silencieux, il plane au-dessus des fins de leg. Ses adversaires parlent de lui comme d’un mauvais présage.'),
        P('ashby', 'Charlotte', 'Ashby', 'La Reine de Cœur', 'ENG', 32, 'f', 'finisseur', 92, 46, 85, 'pro', 'gentleman', 'peak', '#e11d48',
          'Première femme à remporter une épreuve de la Série Atlas. Finisseuse chirurgicale, elle refuse qu’on parle d’elle autrement que comme une joueuse.'),
        P('claessens', 'Pieter', 'Claessens', 'Le Brasseur', 'BE', 36, 'm', 'régulier', 91, 40, 78, 'pro', 'gentleman', 'peak', '#ca8a04',
          'Patron d’une microbrasserie à Gand, il joue comme il brasse : lentement, avec patience. Ses matchs finissent toujours plus tard que prévu.'),
        P('gallagher', 'Cian', 'Gallagher', 'Le Bouclier', 'IE', 29, 'm', 'nerveux', 90, 37, 50, 'pro', 'showman', 'rising', '#15803d',
          'Le chouchou de Dublin, porté par une tribune entière de supporters en vert. Génial à domicile, plus fragile quand il doit voyager.'),
        P('kowalczyk', 'Finn', 'Kowalczyk', 'La Comète', 'DE', 17, 'm', 'showman', 89, 38, 70, 'pro', 'brash', 'rising', '#facc15',
          '17 ans, une carte pro gagnée à sa première École et un compte de fans qui grossit chaque soir. Il dit tout haut que les « vieux » ont fait leur temps.', 'prodigy'),
        P('falcao', 'Rui', 'Falcão', 'O Falcão', 'PT', 33, 'm', 'irrégulier', 89, 36, 62, 'pro', 'showman', 'peak', '#14b8a6',
          'Génial un soir, méconnaissable le lendemain. Personne ne sait lequel viendra, pas même lui. Les parieurs l’adorent et le détestent.'),
        P('lacombe', 'Bastien', 'Lacombe', 'Le Notaire', 'FR', 39, 'm', 'régulier', 88, 39, 80, 'pro', 'gentleman', 'peak', '#1d4ed8',
          'Le meilleur Français du circuit depuis dix ans. Lunettes, chemise repassée, geste administratif : il signe ses victoires en bas de la page, sans bruit.'),
        P('pickering', 'Dean', 'Pickering', 'Le Taureau', 'ENG', 27, 'm', 'scoreur', 88, 36, 60, 'pro', 'brash', 'rising', '#7f1d1d',
          'Il fonce tête baissée sur le T20 et tant pis pour les doubles. A déjà été averti deux fois pour avoir trop célébré devant son adversaire.'),
        P('nyberg', 'Stellan', 'Nyberg', 'L’Iceberg', 'SE', 30, 'm', 'régulier', 87, 40, 82, 'pro', 'cold', 'peak', '#0ea5e9',
          'Le protégé de Lindqvist. On ne voit que 10 % de son talent, disent les commentateurs. Les 90 % restants coulent ses adversaires en fin de match.'),
        P('declercq', 'Wout', 'Declercq', 'Le Tram', 'BE', 25, 'm', 'scoreur', 87, 37, 64, 'pro', 'gentleman', 'rising', '#eab308',
          'Ancien conducteur de tram à Anvers. Il démarre lentement, mais une fois lancé, il ne s’arrête plus qu’au terminus.'),
        P('quinlan', 'Jarrah', 'Quinlan', 'Le Cyclone', 'AU', 28, 'm', 'scoreur', 86, 34, 58, 'pro', 'brash', 'rising', '#facc15',
          'Des 180 en rafale, des doubles parfois capricieux. Il a traversé la moitié du monde pour jouer en Europe et ne compte pas repartir les mains vides.'),
        P('kessler', 'Dwayne', 'Kessler', 'Le Shérif', 'US', 37, 'm', 'showman', 86, 37, 70, 'pro', 'showman', 'peak', '#1e3a8a',
          'Chapeau de cow-boy, bottes, étoile sur la chemise. Il a importé le spectacle américain sur le circuit et fait la loi dans les sessions de nuit.'),
        P('llewellyn', 'Owain', 'Llewellyn', 'Le Mineur', 'WAL', 38, 'm', 'scoreur', 86, 38, 76, 'pro', 'gentleman', 'peak', '#4d7c0f',
          'Fils et petit-fils de mineurs, il creuse ses victoires à la force du poignet. Rarement brillant, jamais facile à battre.'),
        P('garnier', 'Élodie', 'Garnier', 'La Vipère', 'FR', 27, 'f', 'finisseur', 85, 44, 80, 'pro', 'cold', 'rising', '#7c3aed',
          'Elle reste en embuscade toute la manche et frappe au premier double. Ancienne championne de France jeunes, elle vise ouvertement la place de Lacombe.'),
        P('venter', 'Kobus', 'Venter', 'Le Rhino', 'ZA', 44, 'm', 'scoreur', 85, 36, 72, 'pro', 'cold', 'declining', '#57534e',
          'Une charge lourde et lente, mais quand il est lancé, il passe à travers tout. Les jeunes du circuit l’appellent « Oncle Kobus » et il déteste ça.'),
        P('whitcombe', 'Tane', 'Whitcombe', 'Le Kiwi', 'NZ', 33, 'm', 'scoreur', 85, 37, 66, 'pro', 'showman', 'peak', '#047857',
          'Toujours de bonne humeur, toujours en short, même en hiver. Il chante l’hymne de son club de rugby après chaque victoire.'),
        P('moreau', 'Lenny', 'Moreau', 'Disco', 'FR', 30, 'm', 'showman', 84, 36, 64, 'pro', 'showman', 'peak', '#e879f9',
          'Paillettes, chorégraphie et finitions au bull : le public l’adore. Les puristes lèvent les yeux au ciel, puis applaudissent quand même.'),
        P('thibodeau', 'Marc-André', 'Thibodeau', 'L’Orignal', 'CA', 40, 'm', 'régulier', 84, 39, 74, 'pro', 'gentleman', 'peak', '#b45309',
          'Bûcheron québécois devenu pro sur le tard. Il parle lentement, joue lentement et finit par avoir raison de tout le monde.'),
        P('oakes', 'Liam', 'Oakes', 'Le Gamin', 'ENG', 22, 'm', 'irrégulier', 84, 35, 55, 'pro', 'showman', 'rising', '#f472b6',
          'Carte pro à 20 ans, première demi-finale à 21. Capable du meilleur comme du pire dans le même leg. Grand pote de Kowalczyk sur les réseaux.'),
        P('ramalho', 'Thiago', 'Ramalho', 'Carnaval', 'BR', 26, 'm', 'showman', 83, 35, 60, 'pro', 'showman', 'rising', '#22c55e',
          'Il a appris les fléchettes dans un bar de Curitiba tenu par un Anglais exilé. Son entrée en scène dure plus longtemps que certains legs.'),
        P('kerr', 'Alasdair', 'Kerr', 'Le Douanier', 'SCO', 45, 'm', 'régulier', 83, 40, 80, 'pro', 'gentleman', 'declining', '#1e40af',
          'Ancien douanier, il contrôle chaque leg avec la même rigueur. Il ne laisse rien passer, mais ses jambes commencent à fatiguer en fin de soirée.'),
        P('lanzoni', 'Matteo', 'Lanzoni', 'Le Gondolier', 'IT', 33, 'm', 'irrégulier', 82, 35, 58, 'pro', 'showman', 'peak', '#059669',
          'Un balancier ample, presque musical. Quand il trouve le rythme, il chante entre deux volées. Quand il le perd, il chante faux.'),
        P('kisaragi', 'Haruto', 'Kisaragi', 'La Grue', 'JP', 24, 'm', 'finisseur', 82, 42, 76, 'pro', 'cold', 'rising', '#be123c',
          'Partenaire d’entraînement de Tanabe, il a la même patience et déjà presque la même main sur les doubles. On le dit promis au top 16.'),
        P('ferraresi', 'Sandro', 'Ferraresi', 'Le Barbier', 'IT', 42, 'm', 'finisseur', 81, 41, 74, 'pro', 'gentleman', 'declining', '#0f766e',
          'Il tient encore son salon de coiffure à Bologne le lundi. Il rase ses adversaires au millimètre quand il reste moins de 100.'),
        P('ammann', 'Reto', 'Ammann', 'Le Chocolatier', 'CH', 35, 'm', 'finisseur', 81, 42, 72, 'pro', 'gentleman', 'peak', '#78350f',
          'Il fond rarement sous la pression. Le seul Suisse avec une carte, et il distribue des chocolats en salle des joueurs.'),
        P('mackintosh', 'Brodie', 'Mackintosh', 'Le Surfeur', 'AU', 29, 'm', 'showman', 81, 34, 56, 'pro', 'showman', 'peak', '#06b6d4',
          'Il surfe sur la vague tant qu’elle porte. Quand elle retombe, il plonge avec elle. Un des joueurs les plus populaires du circuit.'),
        P('bramwell', 'Harvey', 'Bramwell', 'Le Marchand de sable', 'ENG', 50, 'm', 'régulier', 80, 39, 78, 'pro', 'gentleman', 'declining', '#6b7280',
          'Il endort ses adversaires avec un rythme interminable. Vingt-deux saisons sur le circuit, et toujours sa carte, de justesse.'),
        P('alcantara', 'Rubén', 'Alcántara', 'El Gato', 'ES', 31, 'm', 'nerveux', 80, 36, 48, 'pro', 'brash', 'peak', '#0d9488',
          'Neuf vies, disent ses amis : il a perdu et regagné sa carte trois fois. Il retombe toujours sur ses pattes, souvent à la dernière fléchette.'),

        /* ===== Circuit Challenge (65-82) ===== */
        P('mulvey', 'Connor', 'Mulvey', 'Le Plâtrier', 'ENG', 30, 'm', 'scoreur', 79, 33, 58, 'challenge', 'brash', 'rising', '#d97706',
          'Il enduit les murs la semaine et les tableaux du Challenge le week-end. Il a raté sa carte d’une place l’an dernier et en parle encore.'),
        P('brouwer', 'Lotte', 'Brouwer', 'La Fraise', 'NL', 24, 'f', 'finisseur', 77, 40, 70, 'challenge', 'cold', 'rising', '#e11d48',
          'Ancienne championne d’Europe junior. Elle ne regarde jamais le tableau des scores : seulement le double à venir.'),
        P('nowicki', 'Jakub', 'Nowicki', 'Le Hussard', 'PL', 27, 'm', 'nerveux', 77, 34, 42, 'challenge', 'gentleman', 'rising', '#b91c1c',
          'Charge comme un cavalier, mais sa main tremble au moment de finir. Wierzbicki le surnomme « mon petit frère » et l’entraîne l’été.'),
        P('sjoberg', 'Mikael', 'Sjöberg', 'Le Viking', 'SE', 25, 'm', 'scoreur', 76, 32, 56, 'challenge', 'showman', 'rising', '#2563eb',
          'Barbe tressée, bras de déménageur. Il fait le show au Challenge en attendant d’avoir une vraie scène.'),
        P('lennox', 'Fraser', 'Lennox', 'La Cornemuse', 'SCO', 35, 'm', 'showman', 75, 33, 60, 'challenge', 'showman', 'peak', '#1d4ed8',
          'Il souffle fort avant chaque volée, d’où le surnom. Ancien titulaire de carte, il veut la récupérer avant de raccrocher.'),
        P('belkacem', 'Yanis', 'Belkacem', 'Le Faucon', 'FR', 23, 'm', 'scoreur', 74, 32, 58, 'challenge', 'brash', 'rising', '#0369a1',
          'Le jeune Français qui monte, et qui le fait savoir. Il a battu Lacombe en exhibition et ne l’a jamais laissé oublier.'),
        P('arakawa', 'Kenji', 'Arakawa', 'Le Bonze', 'JP', 38, 'm', 'régulier', 74, 36, 74, 'challenge', 'cold', 'declining', '#9f1239',
          'Méditation avant chaque match, pas un mot pendant. Il a perdu sa carte l’an dernier sans une once d’émotion visible.'),
        P('wolkenhaus', 'Dieter', 'Wolkenhaus', 'Le Métronome', 'DE', 44, 'm', 'régulier', 73, 33, 70, 'challenge', 'cold', 'declining', '#94a3b8',
          'Même rythme, même geste, volée après volée. Impossible à déstabiliser, impossible aussi de le voir accélérer.'),
        P('kaya', 'Emre', 'Kaya', 'Le Taxi', 'DE', 28, 'm', 'irrégulier', 72, 31, 50, 'challenge', 'showman', 'rising', '#facc15',
          'Chauffeur de taxi de nuit à Cologne. Il arrive parfois aux tournois directement après son service, et ça se voit... ou pas.'),
        P('rinaldi', 'Davide', 'Rinaldi', 'Le Pizzaiolo', 'IT', 33, 'm', 'irrégulier', 72, 31, 54, 'challenge', 'showman', 'peak', '#16a34a',
          'Il fait tourner les fléchettes comme une pâte à pizza. Le résultat est parfois savoureux, parfois brûlé.'),
        P('teixeira', 'Joaquim', 'Teixeira', 'Le Pêcheur', 'PT', 41, 'm', 'finisseur', 71, 38, 68, 'challenge', 'gentleman', 'declining', '#0e7490',
          'Patient comme au bout du quai, il attend que l’adversaire morde. Ami de longue date de Falcão, qu’il a initié aux fléchettes.'),
        P('ferrand', 'Hugo', 'Ferrand', 'Le Boulanger', 'FR', 34, 'm', 'régulier', 70, 33, 62, 'challenge', 'gentleman', 'peak', '#c2410c',
          'Levé à 4 heures pour le fournil, il joue l’après-midi les yeux cernés. Personne ne lui a jamais vu une mauvaise attitude.'),
        P('brennagh', 'Aoife', 'Brennagh', 'Trèfle', 'IE', 26, 'f', 'finisseur', 70, 38, 72, 'challenge', 'gentleman', 'rising', '#22c55e',
          'Moyenne modeste, mais une main en or quand il faut trouver le double. Elle a la chance des Irlandais et le travail qui va avec.'),
        P('pruitt', 'Travis', 'Pruitt', 'Le Cow-boy', 'US', 46, 'm', 'showman', 69, 30, 52, 'challenge', 'showman', 'declining', '#92400e',
          'Ancien compère de Kessler, il a moins réussi mais garde le même chapeau. Il raconte des histoires de Las Vegas à qui veut l’entendre.'),
        P('castagnet', 'Bruno', 'Castagnet', 'Le Marteau', 'BE', 37, 'm', 'scoreur', 66, 24, 46, 'challenge', 'brash', 'peak', '#ef4444',
          'Il cogne le T20 sans relâche... et oublie souvent de finir. Un incontournable des tournois belges, toujours une bière à la main entre les matchs.'),

        /* ===== Amateurs : bar & opens régionaux (35-65) ===== */
        P('karim', 'Karim', 'Haddad', 'Le Chambreur', 'FR', 24, 'm', 'scoreur', 52, 18, 50, 'amateur', 'showman', 'rising', '#f59e0b',
          'Ton coéquipier au Zinc depuis toujours. Du talent à revendre, une langue encore plus rapide que son bras, et une peur bleue de rester « le gars du bar » toute sa vie.', 'rival'),
        P('nadia', 'Nadia', 'Ferreira', 'La Patronne', 'FR', 49, 'f', 'régulier', 46, 16, 60, 'amateur', 'gentleman', 'peak', '#be185d',
          'Patronne du Zinc et capitaine de l’équipe du jeudi. Elle a vu passer trois générations de lanceurs et sait reconnaître ceux qui iront loin.', 'barOwner'),
        P('josiane', 'Josiane', 'Morel', 'Mamie Triple', 'FR', 67, 'f', 'régulier', 42, 15, 62, 'amateur', 'gentleman', 'declining', '#a855f7',
          'Retraitée de la Poste, elle joue au Zinc depuis l’ouverture. Lance lentement, compte plus vite que tout le monde et ne rate jamais le D1.'),
        P('pouillard', 'Gérard', 'Pouillard', 'Le Pastis', 'FR', 58, 'm', 'irrégulier', 35, 8, 30, 'amateur', 'showman', 'declining', '#f59e0b',
          'Roi du comptoir depuis 1998, il lance comme il trinque : sans trop viser. Le cinquième homme de l’équipe, indispensable à l’ambiance.'),
        P('dobbs', 'Kevin', 'Dobbs', 'La Pinte', 'ENG', 39, 'm', 'nerveux', 45, 11, 25, 'amateur', 'gentleman', 'peak', '#84cc16',
          'Anglais installé en France, capitaine du Lion Rouge, l’équipe rivale de la ligue. Il tremble dès qu’il reste un double, mais il revient chaque jeudi.'),
        P('lenoir', 'Fabrice', 'Lenoir', 'Le Moustachu', 'FR', 45, 'm', 'irrégulier', 47, 14, 40, 'amateur', 'brash', 'peak', '#78716c',
          'Capitaine du Bar des Sports. Il conteste chaque score, chaque rebond et chaque décision. Au fond, un bon gars.'),
        P('mahe', 'Steve', 'Mahé', 'Le Cariste', 'FR', 33, 'm', 'scoreur', 50, 15, 42, 'amateur', 'showman', 'peak', '#0284c7',
          'Il soulève des palettes toute la journée et des T20 le soir. Moins précis avec les doubles qu’avec son chariot.'),
        P('bensaid', 'Rachid', 'Bensaïd', 'Le Comptable', 'FR', 41, 'm', 'régulier', 55, 21, 58, 'amateur', 'cold', 'peak', '#475569',
          'Il note chaque fléchette dans un carnet depuis douze ans. Il connaît sa moyenne au centième et la tienne aussi.'),
        P('verhoek', 'Sanne', 'Verhoek', 'La Tulipe', 'NL', 29, 'f', 'régulier', 56, 21, 60, 'amateur', 'gentleman', 'rising', '#fb923c',
          'Installée à Lille pour le travail, elle écume les opens régionaux. Pas spectaculaire, mais elle ne lâche jamais une manche facilement.'),
        P('vasseur', 'Thierry', 'Vasseur', 'Le Sanglier', 'FR', 48, 'm', 'scoreur', 58, 20, 48, 'amateur', 'brash', 'declining', '#57534e',
          'Vainqueur de l’open de sa région il y a dix ans, il fonce toujours tête baissée. Il a raté l’École quatre fois et jure que la cinquième sera la bonne.'),
        P('guerin', 'Antoine', 'Guérin', 'Le Géomètre', 'FR', 36, 'm', 'régulier', 57, 22, 56, 'amateur', 'cold', 'peak', '#0f766e',
          'Il mesure tout : la distance au pas de tir, l’angle de la lampe, la température de la salle. Le reste du temps, il gagne des opens.'),
        P('rousset', 'Mélanie', 'Rousset', 'Mel', 'FR', 26, 'f', 'finisseur', 60, 27, 64, 'amateur', 'gentleman', 'rising', '#db2777',
          'La meilleure finisseuse des opens régionaux. Elle prépare l’École depuis deux ans en mettant chaque euro de côté.'),
        P('navarro', 'Grégory', 'Navarro', 'Le Maçon', 'FR', 38, 'm', 'scoreur', 61, 21, 50, 'amateur', 'brash', 'peak', '#b45309',
          'Il construit ses legs brique par brique, à coups de 100. Il n’aime pas les jeunes qui « se prennent pour des pros ».'),
        P('carrel', 'Ludovic', 'Carrel', 'Ludo la Fusée', 'FR', 29, 'm', 'showman', 62, 22, 52, 'amateur', 'showman', 'rising', '#c026d3',
          'Il lance plus vite que son ombre et finit souvent avant d’avoir réfléchi. Les tribunes des salles des fêtes l’adorent.'),
        P('pradel', 'Yohann', 'Pradel', 'Le Kiné', 'FR', 35, 'm', 'nerveux', 64, 24, 36, 'amateur', 'gentleman', 'peak', '#0891b2',
          'Kinésithérapeute de profession, il soigne tout le monde sauf ses nerfs. Le plus fort des amateurs de la région sur le papier.')
    ];

    /* ---------------------------------------------------------------------
       CASTING (personnages récurrents)
       --------------------------------------------------------------------- */
    const cast = {
        mentor: {
            id: 'mentor', name: 'Le Prof', firstName: 'Gérard', lastName: 'Lemoine', nickname: 'Le Prof', age: 61,
            color: '#64748b',
            bio: 'Ancien demi-finaliste du Mondial, prof de maths à la retraite. Il passe ses soirées au comptoir du Zinc, un carnet à la main. Il ne parle pas beaucoup, mais quand il parle, c’est avec des chiffres.'
        },
        rival: {
            proId: 'karim', name: 'Karim', firstName: 'Karim', lastName: 'Haddad', nickname: 'Le Chambreur',
            startIntensity: 12, origin: 'ex-teammate',
            bio: 'Coéquipier du bar, ami d’enfance... pour l’instant.'
        },
        barOwner: {
            id: 'bar', proId: 'nadia', name: 'Nadia', firstName: 'Nadia', lastName: 'Ferreira', nickname: 'La Patronne', color: '#be185d',
            barName: 'Au Zinc', barShort: 'le Zinc', bio: 'Patronne du Zinc, ton premier soutien.'
        },
        journalist: { id: 'press', name: 'Léa Morin', outlet: 'Atlas TV', color: '#0ea5e9' },
        circuit: { id: 'circuit', name: 'Circuit Atlas' },
        number1: { proId: 'rourke' },
        champion: { proId: 'lindqvist' },
        legend: { proId: 'vos' },
        prodigy: { proId: 'kowalczyk' },
        teammates: ['karim', 'nadia', 'josiane', 'pouillard'],
        barTeams: [
            { id: 'zinc', name: 'Au Zinc', captain: 'nadia', players: ['nadia', 'karim', 'josiane', 'pouillard'] },
            { id: 'lionrouge', name: 'Le Lion Rouge', captain: 'dobbs', players: ['dobbs', 'mahe'] },
            { id: 'barsports', name: 'Le Bar des Sports', captain: 'lenoir', players: ['lenoir', 'bensaid'] }
        ]
    };

    /* ---------------------------------------------------------------------
       CHAPITRES D'ACTE (gabarits ; DP.CareerStory.getChapter() les remplit)
       Variables : {first} {nick} {full} {bar} {home} {fee} {season}
       --------------------------------------------------------------------- */
    const chapters = {
        prologue: {
            kicker: 'Prologue', title: 'Jeudi soir',
            body: [
                'Le Zinc sent la bière tiède et le bois verni. Au fond, sous la lampe qui grésille, la cible de la ligue du jeudi.',
                'Ce soir, Nadia a besoin d’un joueur. Karim te fait signe depuis le comptoir : « Allez, {first}, montre-leur. »',
                'Au bout du bar, un vieux monsieur à lunettes ouvre un carnet. Il ne te quitte pas des yeux.'
            ],
            objective: 'Gagne ta place dans l’équipe.'
        },
        route: {
            kicker: 'Acte 1', title: 'La Route',
            body: [
                'Les salles des fêtes, les opens du dimanche, les parkings à 7 heures du matin. Personne ne te connaît, et c’est très bien comme ça.',
                'Le Prof a été clair : « L’École Atlas, c’est dans huit semaines. {fee} € d’inscription. Trouve l’argent, trouve ton jeu. »',
                'Karim, lui, a déjà annoncé à tout le bar qu’il y allait aussi.'
            ],
            objective: 'Réunis {fee} € et qualifie-toi pour l’École Atlas.'
        },
        school: {
            kicker: 'Acte 2', title: 'L’École',
            body: [
                'Un hall de congrès, soixante-quatre cibles, et un silence que tu n’as jamais entendu dans un bar.',
                'Quatre journées. Une carte pro au vainqueur de chacune, et huit de plus au classement. Ici, chaque match est une finale.',
                '« Ne regarde pas le tableau, regarde le double », a murmuré le Prof en te serrant l’épaule.'
            ],
            objective: 'Décroche ta carte Atlas.'
        },
        card: {
            kicker: 'Acte 3', title: 'La Carte',
            body: [
                'C’est officiel : {full} a sa carte sur le circuit Atlas. Deux saisons pour prouver que ce n’est pas un accident.',
                'Au Zinc, Nadia a accroché ta photo au-dessus de la cible. Karim n’a pas encore appelé.',
                'Les tableaux de soixante-quatre, les hôtels de zone industrielle, les noms que tu voyais à la télé. Bienvenue.'
            ],
            objective: 'Garde ta carte : top 64 de l’Ordre du Mérite à la fin de ta 2e saison.'
        },
        schoolFail: {
            kicker: 'Coup dur', title: 'Pas cette fois',
            body: [
                'Pas de carte. Le parking du hall de congrès n’a jamais semblé aussi long.',
                'Dans la voiture, le Prof sort son carnet : « On ne rate pas l’École. On apprend ce qui manquait. »',
                'La saison Challenge t’attend. Douze semaines, deux cartes pour les meilleurs. La porte est encore ouverte.'
            ],
            objective: 'Finis dans le top 2 du classement Challenge.'
        },
        challenge: {
            kicker: 'Nouvelle route', title: 'Le Challenge',
            body: [
                'Des gymnases, des tableaux interminables, des joueurs qui ont tous une histoire de carte perdue ou jamais gagnée.',
                'Ici, personne ne te fera de cadeau : tout le monde veut la même chose que toi.',
                '« Deux places, {first}. Il y a deux places. Une seule doit t’intéresser. »'
            ],
            objective: 'Top 2 du classement Challenge = carte Atlas.'
        },
        cardLost: {
            kicker: 'Retour à la case départ', title: 'La carte s’envole',
            body: [
                'Hors du top 64. Deux saisons de circuit, et la carte repart d’où elle est venue.',
                'Le téléphone sonne. C’est Nadia : « Le jeudi, la cible est toujours là. Et toi aussi. »',
                'Retour à l’École. Cette fois, tu sais exactement ce qui t’attend.'
            ],
            objective: 'Reprends ta carte à l’École.'
        },
        scene: {
            kicker: 'Acte 4', title: 'La Scène',
            body: [
                'Carte renouvelée. Les caméras commencent à connaître ton visage et les commentateurs savent prononcer ton nom.',
                'Rourke est toujours là-haut. Kowalczyk aussi, et il le dit à qui veut l’entendre.',
                'Le Prof a refermé son vieux carnet : « Maintenant, {first}, il ne s’agit plus de survivre. Il s’agit de gagner. »'
            ],
            objective: 'Entre dans le top 32 et gagne ton premier grand titre.'
        },
        seasonStart: {
            kicker: 'Saison {season}', title: 'Nouvelle saison',
            body: [
                'Le compteur repart. Les points d’il y a deux ans vont tomber, et il faudra les défendre.',
                'Le Prof a déjà rempli une nouvelle page de son carnet. En haut, en lettres capitales : ton nom.'
            ],
            objective: 'Défends ton classement.'
        }
    };

    DP.CareerContent = {
        countries, regions, styles, origins, nicknames, namePools, pros, cast, chapters,
        getCountry(code) { return countries.find((c) => c.code === code) || null; },
        getPro(id) { return pros.find((p) => p.id === id) || null; },
        getStyle(id) { return styles.find((s) => s.id === id) || null; },
        getOrigin(id) { return origins.find((o) => o.id === id) || null; }
    };
})(window.DP);
