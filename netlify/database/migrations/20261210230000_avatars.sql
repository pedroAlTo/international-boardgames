-- Avatar del usuario: un avatar predefinido (/avatars/*.svg) o una imagen subida (/api/img/...).
ALTER TABLE users ADD COLUMN avatar text NOT NULL DEFAULT '';
