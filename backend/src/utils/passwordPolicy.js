const MENSAJE_PASSWORD =
  'La contraseña debe tener al menos 10 caracteres, con letras y números.';

const esPasswordValida = (password) => {
  if (typeof password !== 'string' || password.length < 10) {
    return false;
  }

  return /[A-Za-z]/.test(password) && /\d/.test(password);
};

module.exports = { MENSAJE_PASSWORD, esPasswordValida };
