const MovieDependency = require('../models/MovieDependency');

const CURATED_CINEPATH_DEPENDENCIES = [
  // 1. Spider-Man: Brand New Day (Future MCU Spider-Man installment)
  {
    tmdbId: 1000001, // Synthetic / internal ID for anticipated Spider-Man: Brand New Day
    title: 'Spider-Man: Brand New Day',
    tagline: 'Get familiar with the story before watching this movie.',
    franchise: 'Spider-Man (MCU)',
    prerequisites: [
      {
        tmdbId: 634649,
        title: 'Spider-Man: No Way Home',
        year: '2021',
        posterPath: '/1g0dhYtq4irTY1GPXvft6k4YLjm.jpg',
        runtime: 148,
        releaseDate: '15/12/2021',
        type: 'essential',
        relationshipLabel: 'Previous installment',
        note: "Provides important context for Peter Parker's multiverse arc, personal sacrifice, and universal memory erasure.",
        order: 1,
      },
      {
        tmdbId: 429617,
        title: 'Spider-Man: Far From Home',
        year: '2019',
        posterPath: '/4q2NNZ4avZbe3493JupTeJh99Mo.jpg',
        runtime: 129,
        releaseDate: '28/06/2019',
        type: 'recommended',
        relationshipLabel: 'Earlier installment',
        note: "Establishes Peter's identity exposure, Tony Stark's technological legacy, and the origin of the public fallout.",
        order: 2,
      },
      {
        tmdbId: 315635,
        title: 'Spider-Man: Homecoming',
        year: '2017',
        posterPath: '/c24sv2weTHPsmDa7jEMN0m2P3RT.jpg',
        runtime: 133,
        releaseDate: '05/07/2017',
        type: 'optional',
        relationshipLabel: 'Origin trilogy start',
        note: "Origins of MCU Peter Parker navigating life as a high-school neighborhood hero under Stark's guidance.",
        order: 3,
      },
    ],
  },

  // 2. Avengers: Doomsday (2026, TMDB 1003596)
  {
    tmdbId: 1003596,
    title: 'Avengers: Doomsday',
    tagline: 'Understand the multiverse crisis before Doctor Doom strikes.',
    franchise: 'Marvel Cinematic Universe',
    prerequisites: [
      {
        tmdbId: 299534,
        title: 'Avengers: Endgame',
        year: '2019',
        posterPath: '/or06FN3Dka5tukK1e9sl16pB3iy.jpg',
        runtime: 181,
        releaseDate: '24/04/2019',
        type: 'essential',
        relationshipLabel: 'Infinity Saga finale',
        note: 'Climactic battle that reorganized the universe and left major leadership voids across the Avengers.',
        order: 1,
      },
      {
        tmdbId: 299536,
        title: 'Avengers: Infinity War',
        year: '2018',
        posterPath: '/7WsyChQLEftFiDOVTGkv3hFpyyt.jpg',
        runtime: 149,
        releaseDate: '25/04/2018',
        type: 'essential',
        relationshipLabel: 'Cosmic conflict baseline',
        note: 'Crucial demonstration of universal threats, hero dispersal, and the fragility of cosmic balance.',
        order: 2,
      },
      {
        tmdbId: 271110,
        title: 'Captain America: Civil War',
        year: '2016',
        posterPath: '/rAG1SpeLocV27z42nkW7jJgtxqv.jpg',
        runtime: 147,
        releaseDate: '27/04/2016',
        type: 'recommended',
        relationshipLabel: 'Avengers faction origins',
        note: 'Explains ideological schisms, political oversight of enhanced individuals, and character estrangements.',
        order: 3,
      },
      {
        tmdbId: 453395,
        title: 'Doctor Strange in the Multiverse of Madness',
        year: '2022',
        posterPath: '/9Gtg2DzBhmYamXBS1hKAhiwbBKS.jpg',
        runtime: 126,
        releaseDate: '04/05/2022',
        type: 'optional',
        relationshipLabel: 'Multiverse mechanics',
        note: 'Details the mechanics of incursions, dreamwalking, and the collapse of boundary barriers between dimensions.',
        order: 4,
      },
    ],
  },

  // 3. Deadpool & Wolverine (2024, TMDB 533535)
  {
    tmdbId: 533535,
    title: 'Deadpool & Wolverine',
    tagline: 'Essential viewing for the multiversal mutant team-up of the decade.',
    franchise: 'Deadpool & X-Men',
    prerequisites: [
      {
        tmdbId: 383498,
        title: 'Deadpool 2',
        year: '2018',
        posterPath: '/to0spRl1CMDvyUbvn99F41mHox0.jpg',
        runtime: 119,
        releaseDate: '15/05/2018',
        type: 'essential',
        relationshipLabel: 'Previous installment',
        note: "Direct continuation of Wade Wilson's timeline tampering, emotional grief, and personal circle.",
        order: 1,
      },
      {
        tmdbId: 263115,
        title: 'Logan',
        year: '2017',
        posterPath: '/fnbjcRDYn6YviCcePDnGdyAkYsB.jpg',
        runtime: 137,
        releaseDate: '28/02/2017',
        type: 'recommended',
        relationshipLabel: 'Wolverine emotional core',
        note: 'Establishes the mythic ending of Wolverine and sets up the multiversal legacy that Wade seeks to honor.',
        order: 2,
      },
      {
        tmdbId: 293660,
        title: 'Deadpool',
        year: '2016',
        posterPath: '/zq8Cl3pnWMrflqqTVPQQIumflPn.jpg',
        runtime: 108,
        releaseDate: '09/02/2016',
        type: 'recommended',
        relationshipLabel: 'Origin story',
        note: 'Introduction to Wade Wilson, Weapon X transformations, and the trademark irreverent humor.',
        order: 3,
      },
    ],
  },

  // 4. Dune: Part Two (2024, TMDB 693134)
  {
    tmdbId: 693134,
    title: 'Dune: Part Two',
    tagline: 'Witness the complete prophecy of Muad\'Dib from the beginning.',
    franchise: 'Dune Saga',
    prerequisites: [
      {
        tmdbId: 438631,
        title: 'Dune',
        year: '2021',
        posterPath: '/d5NXSklXo0qyIYkgV94XAgMIckC.jpg',
        runtime: 155,
        releaseDate: '15/09/2021',
        type: 'essential',
        relationshipLabel: 'Direct predecessor (Part 1)',
        note: 'Direct first half of the saga depicting House Atreides, the Harkonnen betrayal, and Paul\'s desert refuge.',
        order: 1,
      },
    ],
  },

  // 5. Spider-Man: No Way Home (2021, TMDB 634649)
  {
    tmdbId: 634649,
    title: 'Spider-Man: No Way Home',
    tagline: 'Track Peter Parker\'s journey through identity exposure and multiversal rifts.',
    franchise: 'Spider-Man (MCU)',
    prerequisites: [
      {
        tmdbId: 429617,
        title: 'Spider-Man: Far From Home',
        year: '2019',
        posterPath: '/4q2NNZ4avZbe3493JupTeJh99Mo.jpg',
        runtime: 129,
        releaseDate: '28/06/2019',
        type: 'essential',
        relationshipLabel: 'Direct predecessor',
        note: 'Concludes with the catastrophic public revelation of Peter Parker\'s secret identity by Mysterio.',
        order: 1,
      },
      {
        tmdbId: 315635,
        title: 'Spider-Man: Homecoming',
        year: '2017',
        posterPath: '/c24sv2weTHPsmDa7jEMN0m2P3RT.jpg',
        runtime: 133,
        releaseDate: '05/07/2017',
        type: 'recommended',
        relationshipLabel: 'Trilogy start',
        note: 'Establishes Peter\'s bonds with Ned Leeds, MJ, Happy Hogan, and Aunt May.',
        order: 2,
      },
    ],
  },

  // 6. John Wick: Chapter 4 (2023, TMDB 603692)
  {
    tmdbId: 603692,
    title: 'John Wick: Chapter 4',
    tagline: 'Follow the continental rules and High Table contracts leading to Wick\'s freedom.',
    franchise: 'John Wick Saga',
    prerequisites: [
      {
        tmdbId: 458156,
        title: 'John Wick: Chapter 3 - Parabellum',
        year: '2019',
        posterPath: '/ziEuG1essDuWuC5lpWUaw1uXY2O.jpg',
        runtime: 131,
        releaseDate: '15/05/2019',
        type: 'essential',
        relationshipLabel: 'Direct predecessor',
        note: 'Directly details the worldwide bounty, Continental revocation, and the alliance with the Bowery King.',
        order: 1,
      },
      {
        tmdbId: 324552,
        title: 'John Wick: Chapter 2',
        year: '2017',
        posterPath: '/kRmitim5w1pGvC5qXl5Bwhq56mD.jpg',
        runtime: 122,
        releaseDate: '08/02/2017',
        type: 'essential',
        relationshipLabel: 'Origin of excommunicado',
        note: 'Reveals the unbreakable blood oath markers and the fateful Continental killing that triggered the hunt.',
        order: 2,
      },
      {
        tmdbId: 245891,
        title: 'John Wick',
        year: '2014',
        posterPath: '/fZPSMVsaZ4qY2i4W2k1oBwN2mZ.jpg',
        runtime: 101,
        releaseDate: '22/10/2014',
        type: 'recommended',
        relationshipLabel: 'Catalyst & underworld introduction',
        note: 'The original tragedy that brought the Baba Yaga out of peaceful retirement.',
        order: 3,
      },
    ],
  },

  // 7. The Dark Knight Rises (2012, TMDB 49026)
  {
    tmdbId: 49026,
    title: 'The Dark Knight Rises',
    tagline: 'Understand the rise and sacrifice of Gotham\'s protector.',
    franchise: 'The Dark Knight Trilogy',
    prerequisites: [
      {
        tmdbId: 155,
        title: 'The Dark Knight',
        year: '2008',
        posterPath: '/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
        runtime: 152,
        releaseDate: '16/07/2008',
        type: 'essential',
        relationshipLabel: 'Direct predecessor',
        note: 'Harvey Dent\'s corruption, the Joker\'s chaos, and Batman accepting false blame for eight years of peace.',
        order: 1,
      },
      {
        tmdbId: 272,
        title: 'Batman Begins',
        year: '2005',
        posterPath: '/8RW2runo2aoJIkFcRsw4gyj7ijb.jpg',
        runtime: 140,
        releaseDate: '10/06/2005',
        type: 'essential',
        relationshipLabel: 'Foundational origins',
        note: 'Bruce Wayne\'s training under Ra\'s al Ghul and the League of Shadows lore that returns to destroy Gotham.',
        order: 2,
      },
    ],
  },

  // 8. Harry Potter and the Deathly Hallows: Part 2 (2011, TMDB 12445)
  {
    tmdbId: 12445,
    title: 'Harry Potter and the Deathly Hallows: Part 2',
    tagline: 'Complete the journey before the battle of Hogwarts.',
    franchise: 'Wizarding World',
    prerequisites: [
      {
        tmdbId: 12444,
        title: 'Harry Potter and the Deathly Hallows: Part 1',
        year: '2010',
        posterPath: '/iGoXQrOXBtfrv4c0rGq2W1nKqYg.jpg',
        runtime: 146,
        releaseDate: '17/11/2010',
        type: 'essential',
        relationshipLabel: 'Direct predecessor (Part 1)',
        note: 'The Horcrux hunt, ministry takeover, Malfoy Manor escape, and Voldemort seizing the Elder Wand.',
        order: 1,
      },
      {
        tmdbId: 767,
        title: 'Harry Potter and the Half-Blood Prince',
        year: '2009',
        posterPath: '/z7uo9zmQdQwlkemvB4yJmZ1Xg67.jpg',
        runtime: 153,
        releaseDate: '07/07/2009',
        type: 'essential',
        relationshipLabel: 'Horcrux discovery',
        note: 'Dumbledore reveals Voldemort\'s divided soul, memories of Tom Riddle, and the astronomy tower sacrifice.',
        order: 2,
      },
    ],
  },

  // 9. Top Gun: Maverick (2022, TMDB 361743)
  {
    tmdbId: 361743,
    title: 'Top Gun: Maverick',
    tagline: 'Discover the high-altitude history and bond between Maverick and Goose.',
    franchise: 'Top Gun',
    prerequisites: [
      {
        tmdbId: 744,
        title: 'Top Gun',
        year: '1986',
        posterPath: '/xBaag438ZtN73c5Qk4vFjP49M7m.jpg',
        runtime: 110,
        releaseDate: '16/05/1986',
        type: 'recommended',
        relationshipLabel: 'Original classic',
        note: 'Crucial backstory of Pete Mitchell\'s bond and fatal training flight with Goose, framing his guilt with Rooster.',
        order: 1,
      },
    ],
  },

  // 10. The Batman Part II (2026, TMDB 1058638)
  {
    tmdbId: 1058638,
    title: 'The Batman Part II',
    tagline: 'Follow Bruce Wayne\'s transition from vengeful shadow to beacon of hope.',
    franchise: 'The Batman Epic Crime Saga',
    prerequisites: [
      {
        tmdbId: 414906,
        title: 'The Batman',
        year: '2022',
        posterPath: '/74xTEgt7R36Fpooo50r9T25onhq.jpg',
        runtime: 176,
        releaseDate: '01/03/2022',
        type: 'essential',
        relationshipLabel: 'Direct predecessor',
        note: 'The Riddler\'s murder mystery, the flooding of Gotham City, and Bruce\'s realization of what true justice means.',
        order: 1,
      },
    ],
  },
];

// Database seeder function that ensures curated dependencies exist
const seedCinePathDependencies = async () => {
  try {
    for (const dep of CURATED_CINEPATH_DEPENDENCIES) {
      await MovieDependency.findOneAndUpdate(
        { tmdbId: dep.tmdbId },
        { $set: dep },
        { upsert: true, new: true }
      );
    }
    console.log('[CinePath Engine] Curated movie prerequisites seeded successfully');
  } catch (err) {
    console.error('[CinePath Engine] Error seeding dependencies:', err.message);
  }
};

module.exports = {
  CURATED_CINEPATH_DEPENDENCIES,
  seedCinePathDependencies,
};
