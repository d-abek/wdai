# Księgarnia — trzy mikroserwisy

## 1. Zainstaluj zależności

Otwórz folder `lab04` w VS Code i uruchom terminal PowerShell w tym folderze. Potrzebujesz Node.js z npm (projekt sprawdzono na Node.js 26) i rozszerzenia **REST Client** (`humao.rest-client`) w VS Code.

```powershell
New-Item -ItemType Directory -Force .venv | Out-Null
npm.cmd install --prefix .\.venv --cache .\.venv\.npm-cache --no-audit --no-fund express@5.3.0 sequelize@6.37.8 sqlite3@6.0.1 jsonwebtoken@9.0.3 bcryptjs@3.0.3
```

`--prefix` umieszcza paczki w `.venv/node_modules`, a `--cache` zapisuje pamięć podręczną npm w `.venv`. Serwisy wczytują paczki z tej lokalizacji bez aktywowania środowiska.

## 2. Uruchom serwisy

Otwórz trzy terminale PowerShell w `lab04`. W **każdym** wykonaj poniższe polecenie i wpisz ten sam sekret JWT:

```powershell
$env:JWT_SECRET = Read-Host "Podaj wspólny sekret JWT"
```

| Terminal | Polecenie | Port |
|---|---|---|
| 1 | `node .\services\books.js` | 3001 |
| 2 | `node .\services\orders.js` | 3002 |
| 3 | `node .\services\users.js` | 3003 |

Każdy serwis utworzy własną bazę SQLite przy pierwszym starcie. Gdy wszystkie trzy wypiszą komunikat o nasłuchiwaniu, zostaw terminale otwarte.

## 3. Sprawdź API w REST Client

Otwórz [ksiegarnia.http](ksiegarnia.http) i wysyłaj żądania od góry przez **Send Request**. Przy logowaniu wpisz te same dane co przy rejestracji. Jeśli konto już istnieje, zacznij od logowania.

W każdym żądaniu z nagłówkiem `Authorization` zastąp `WKLEJ_TOKEN` wartością `token` z logowania, bez cudzysłowów. W adresach i polach JSON zastąp przykładowe `0` właściwym numerem. Użyj `userId` z logowania, `id` z dodania książki jako `bookId` oraz `id` ze złożenia zamówienia jako identyfikatora zamówienia.

| Krok | Żądanie | Oczekiwany wynik |
|---|---|---|
| 1 | Zarejestruj użytkownika | `201` i identyfikator |
| 2 | Zaloguj się | `200`, token JWT i `userId` |
| 3 | Dodaj książkę | `201` i identyfikator |
| 4 | Pobierz wszystkie książki | `200`, lista zawiera dodaną książkę |
| 5 | Pobierz dodaną książkę | `200`, tytuł „Solaris” |
| 6 | Złóż zamówienie | `201` i identyfikator |
| 7 | Zmień liczbę egzemplarzy | `204` |
| 8 | Pobierz zamówienia użytkownika | `200`, zamówienie ma `quantity: 2` |
| 9 | Usuń zamówienie | `204` |
| 10 | Usuń książkę | `204` |

Po testach zatrzymaj serwisy przez **Ctrl+C** w każdym terminalu.
