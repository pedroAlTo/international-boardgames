-- Roles de administración en cuentas registradas. El PIN (ADMIN_PIN) pasa a ser solo una llave de emergencia
-- para nombrar Main Admin a la cuenta con la que se ha iniciado sesión.
--   main  → acceso a todo
--   event → eventos, mesas, resultados, peticiones, propuestas, catálogo y campañas; solo edita o borra sus eventos
ALTER TABLE users ADD COLUMN role text NOT NULL DEFAULT '' CHECK (role IN ('', 'event', 'main'));
ALTER TABLE events ADD COLUMN creator_user_id text REFERENCES users(id) ON DELETE SET NULL;

-- Estado de la cuenta: '' normal · 'blocked' (ve y se apunta, pero no crea eventos, campañas ni juegos)
-- · 'banned' (no puede usar ninguna función). must_change_pw: contraseña temporal puesta por un Main Admin.
ALTER TABLE users ADD COLUMN status text NOT NULL DEFAULT '' CHECK (status IN ('', 'blocked', 'banned'));
ALTER TABLE users ADD COLUMN must_change_pw boolean NOT NULL DEFAULT false;
