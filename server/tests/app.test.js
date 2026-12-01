const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  isMovieUnreleased,
  parseDateToYMD,
  formatToDDMMYYYY,
} = require('../utils/releaseDateUtils');
const { getCuratedDependencyByTmdbId } = require('../services/cinepathSeedData');
const { getMoviePrerequisites } = require('../controllers/cinepathController');
const Watchlist = require('../models/Watchlist');
const Collection = require('../models/Collection');
const Lobby = require('../models/Lobby');

describe('Release Date & Unreleased Rules', () => {
  it('treats past release dates as released even for previously upcoming titles', () => {
    assert.equal(isMovieUnreleased('2026-07-29', 'Spider-Man: Brand New Day'), false);
    assert.equal(isMovieUnreleased('2026-11-18', 'The Hunger Games: Sunrise on the Reaping'), false);
  });

  it('treats future dates as unreleased and formats dates in DD/MM/YYYY', () => {
    const futureYear = new Date().getFullYear() + 2;
    const futureISO = `${futureYear}-12-17`;
    assert.equal(isMovieUnreleased(futureISO, 'Future Blockbuster'), true);
    assert.equal(parseDateToYMD(futureISO, 'Future Blockbuster'), futureISO);
    assert.equal(formatToDDMMYYYY(futureISO), `17/12/${futureYear}`);
  });

  it('falls back to curated future date when unscheduled sequel lacks releaseDate', () => {
    assert.equal(isMovieUnreleased('', 'Avengers: Secret Wars'), true);
    assert.equal(formatToDDMMYYYY('', 'Avengers: Secret Wars'), '17/12/2027');
  });
});

describe('In-Memory CinePath Engine', () => {
  it('resolves curated prerequisites from memory without MongoDB', async () => {
    const curated = getCuratedDependencyByTmdbId(634649);
    assert.ok(curated);
    assert.equal(curated.title, 'Spider-Man: No Way Home');
    assert.ok(curated.prerequisites.length >= 2);

    let capturedStatus = null;
    let capturedBody = null;
    const req = { params: { tmdbId: '634649' } };
    const res = {
      status(code) {
        capturedStatus = code;
        return {
          json(payload) {
            capturedBody = payload;
          },
        };
      },
    };

    await getMoviePrerequisites(req, res, (err) => {
      if (err) throw err;
    });

    assert.equal(capturedStatus, 200);
    assert.equal(capturedBody.success, true);
    assert.equal(capturedBody.data.source, 'curated');
    assert.equal(capturedBody.data.prerequisites[0].title, 'Spider-Man: Far From Home');
    assert.ok(capturedBody.data.prerequisites[0].posterPath.startsWith('/'));
  });
});

describe('MongoDB Minimal Storage Schemas', () => {
  it('omits posterPath, backdropPath, and overview from Watchlist, Collection, and Lobby schemas', () => {
    assert.equal(Boolean(Watchlist.schema.path('posterPath')), false);
    assert.equal(Boolean(Watchlist.schema.path('backdropPath')), false);
    assert.equal(Boolean(Watchlist.schema.path('overview')), false);

    const collectionMovieSchema = Collection.schema.path('movies').schema;
    assert.equal(Boolean(collectionMovieSchema.path('posterPath')), false);
    assert.equal(Boolean(collectionMovieSchema.path('backdropPath')), false);

    const lobbyBallotSchema = Lobby.schema.path('ballot').schema;
    assert.equal(Boolean(lobbyBallotSchema.path('posterPath')), false);
    assert.equal(Boolean(lobbyBallotSchema.path('backdropPath')), false);
    assert.equal(Boolean(lobbyBallotSchema.path('overview')), false);
  });
});
