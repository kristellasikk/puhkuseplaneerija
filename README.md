# Puhkusepäevade Planeerija

See leht aitab leida, millal on kõige targem puhkust võtta. Leht vaatab Eesti riigipühi ja nädalavahetusi ning näitab, milliste päevade vabaks võtmisega saab kõige pikema puhkuse.

Leht on mõeldud peredele ja töötavatele inimestele, kes tahavad oma puhkust planeerida.

## Link
https://kristellasikk.github.io/puhkuseplaneerija/

## Mida leht teeb
- näitab valitud aasta Eesti riigipühi
- leiab sildpäevad, ehk tööpäevad pühade ja nädalavahetuste vahel
- saab valida, mitu puhkusepäeva oled valmis kasutama
- saab lisada pereliikmeid ja nende puhkusepäevad
- saab salvestada plaane ja näha, palju puhkusepäevi alles jääb

## Kasutatud tehnoloogiad
- **API:** Nager.Date, mis annab Eesti riigipühad
- **Andmebaas:** Supabase, kus on tabelid `pereliikmed` ja `plaanid`
- **CSS-raamistik:** Bootstrap 5
- HTML, CSS ja JavaScript

## Kuidas see töötab
Leht otsib tööpäevi, mis jäävad pühade ja nädalavahetuste vahele, ja näitab variante, kus väikese arvu puhkusepäevadega saab kõige rohkem vaba aega.