const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const special = '!@#$%&*?-_+=';
const sample = new Uint32Array(1);

function randomIndex(count) {
  const range = 2 ** 32;
  const limit = range - range % count;
  do {
    crypto.getRandomValues(sample);
  } while (sample[0] >= limit);
  return sample[0] % count;
}

document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  const min = Number(document.querySelector('#minimum').value);
  const max = Number(document.querySelector('#maksimum').value);
  if (min < 1 || max < min || max > 4096) {
    alert('Podaj długości od 1 do 4096 znaków. Minimum musi być mniejsze lub równe maksimum.');
    return;
  }

  const required = [];
  if (document.querySelector('#wielkie').checked) required.push(uppercase);
  if (document.querySelector('#specjalne').checked) required.push(special);
  if (max < required.length) {
    alert('Zwiększ maksymalną długość, aby zmieścić wszystkie wybrane rodzaje znaków.');
    return;
  }

  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789' + required.join('');
  const shortest = Math.max(min, required.length);
  const length = shortest + randomIndex(max - shortest + 1);
  const password = required.map(group => group[randomIndex(group.length)]);
  while (password.length < length) {
    password.push(alphabet[randomIndex(alphabet.length)]);
  }
  for (let i = password.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [password[i], password[j]] = [password[j], password[i]];
  }
  alert(password.join(''));
});
