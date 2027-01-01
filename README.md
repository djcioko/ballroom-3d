# Ballroom Party – Masked Ball Interactive Overlay

Aplicație TikTok Live: scenă de dans tip bal mascat, 10 invitați dansatori, overlay fețe, automatizare pe gift-uri și intrări în chat.

## Link
https://djcioko.github.io/ballroom-party/

## Cum funcționează acum

- **DJ** apare de la început ca **DJ CIOKO**
- Orice user care intră în chat (chiar și cu **0 taps**) apare pe ring-ul de dans dacă există loc liber
- La **50 taps** → primește coroană
- La **100 taps** → trece la DJ Booth
- Share → +500 puncte

## Simulator
- **Intrare în Chat (Dans)** → adaugă un user pe ring (unu câte unu)
- Poți adăuga câți vrei, unul câte unul
- Buton "Simulează 5 intrări random" pentru test rapid

## Assets – Important despre body-uri și fețe

### Body-uri (costume fără față)
**Da, e nevoie să le dai individual (unu câte unu), nu în grup.**

De ce?
- Fiecare personaj are poziție proprie pe scenă
- Fața se suprapune separat pe fiecare body
- Dacă trimiți o poză de grup, nu putem separa automat corpurile curat

**Recomandare:**
1. Taie fiecare costum (body) separat din poza de grup
2. Salvează-le ca:
   - `char-0.png`
   - `char-1.png`
   - ...
   - `char-9.png`
3. Urcă-le în `assets/characters/`

Fundalul transparent (PNG) e ideal.

### Fețe (crop automat)
Când un user intră:
- Se caută automat o poză de profil în folderul pe care îl vei selecta
- Se face crop pe față (va fi adăugat cu MediaPipe / face-api)
- Se pune peste body-ul asignat

Deocamdată funcționează cu URL de avatar sau rămâne blank.

## Upload Fundal
Acceptă **foto** și **video mp4/webm** (rulează în loop).

## Următorii pași
- Integrare body-uri individuale
- Selectare folder poze profil + crop față automat
- Face detection real
