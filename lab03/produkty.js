const search = document.querySelector('#fraza');
const order = document.querySelector('#kolejnosc');
const message = document.querySelector('#komunikat');
const tableBody = document.querySelector('tbody');
let products = [];

function renderProducts() {
  const phrase = search.value.trim().toLowerCase();
  const filtered = products.filter(product =>
    product.title.toLowerCase().includes(phrase) || product.description.toLowerCase().includes(phrase)
  );
  if (order.value !== 'original') {
    const direction = order.value === 'asc' ? 1 : -1;
    filtered.sort((a, b) => direction * a.title.localeCompare(b.title, 'pl'));
  }

  tableBody.replaceChildren();
  for (const product of filtered) {
    const row = tableBody.insertRow();
    const image = document.createElement('img');
    image.src = product.thumbnail;
    image.alt = product.title;
    image.loading = 'lazy';
    row.insertCell().append(image);
    row.insertCell().textContent = product.title;
    row.insertCell().textContent = product.description;
  }
  message.hidden = filtered.length > 0;
  message.textContent = filtered.length ? '' : 'Brak pasujących produktów.';
}

async function loadProducts() {
  try {
    const response = await fetch('https://dummyjson.com/products');
    if (!response.ok) throw new Error('Błąd pobierania produktów');
    const data = await response.json();
    products = data.products.slice(0, 30);
    renderProducts();
    search.addEventListener('input', renderProducts);
    order.addEventListener('change', renderProducts);
  } catch {
    message.textContent = 'Nie udało się pobrać produktów. Odśwież stronę, aby spróbować ponownie.';
  }
}

loadProducts();
