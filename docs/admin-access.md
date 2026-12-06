# Reset an admin password

An owner with Railway access can reset an existing admin account from the running **web service**. Deploy the commit containing `scripts/reset-admin-password.js` first.

If a browser terminal is available for that web service, run:

```sh
npm run admin:reset
```

Alternatively, use Railway's CLI from PowerShell:

```powershell
npm install -g @railway/cli
railway login
railway link
railway ssh
```

During linking, select the Allston Son Dakika project, the production environment, and the `allstonsondakika` **web** service. In the remote shell, run `npm run admin:reset`. If necessary, `cd /app` first. Railway SSH may ask you to register an SSH key the first time it is used. See [Railway SSH](https://docs.railway.com/cli/ssh).

The command lists existing usernames, asks which account to reset, then asks twice for the new password. Password input is hidden and is never passed as a command argument or printed. Use at least 6 characters (a longer unique passphrase is recommended); bcrypt accepts up to 72 UTF-8 bytes.

The command updates only the selected account, stores a bcrypt hash, and invalidates that account's existing sessions. It leaves other users and all articles intact. A missing username, mismatched confirmation, or failed transaction leaves the password unchanged. It does not create a new account. Sign in again at `/admin/login` after success.

`ADMIN_BOOTSTRAP_JSON` creates accounts only when the admin table is empty. Re-adding that variable will not reset existing passwords.
