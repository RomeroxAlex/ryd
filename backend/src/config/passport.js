const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { crearOActualizarUsuarioGoogle } = require('../modules/auth/auth.service');

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy(
    {
      clientID:     process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL:  process.env.GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const result = await crearOActualizarUsuarioGoogle(profile);
        done(null, result);
      } catch (err) {
        done(err, null);
      }
    }
  ));
}

// Serialización mínima — solo para el handshake OAuth (no se usan sesiones persistentes)
passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

module.exports = passport;
