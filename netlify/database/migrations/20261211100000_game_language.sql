-- Idioma de la edición del juego (código ISO de 2 letras, o 'xx' si no depende del idioma). Opcional.
ALTER TABLE games ADD COLUMN lang text NOT NULL DEFAULT '';
-- Todos los juegos registrados hasta ahora son ediciones en inglés.
UPDATE games SET lang = 'en';
