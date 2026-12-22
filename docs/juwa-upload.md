# Putting juwa.co.za online

The site is plain files with no build step. Upload the **contents** of `juwa/` (not the folder
itself) into the domain's `public_html`, including the hidden `.htaccess`.

`index.html` must end up at `public_html/index.html`. The 404 page expects the site to be at the
root of the domain, not in a subfolder.

To make one file to upload, run this from the repository root (the `.` picks up `.htaccess`):

```sh
cd juwa && zip -r ../juwa-site.zip .
```

## DirectAdmin (Webway, where juwa.co.za is hosted)

Menu names differ between DirectAdmin versions and skins, so look for the nearest match.

1. Log in and select juwa.co.za.
2. Open the file manager and go to `domains/juwa.co.za/public_html`.
3. Move any placeholder page from the host (such as a default `index.html`) out of the way.
4. Upload `juwa-site.zip`, extract it there, then delete the zip. FTP or SFTP works too.
5. Turn on showing hidden files and check that `.htaccess` is there.
6. Open `http://juwa.co.za` and check that the site loads with its fonts and logo.

## cPanel

1. Open File Manager and go to `public_html` (for an addon domain, that domain's folder).
2. In the File Manager settings, turn on showing hidden files (dotfiles).
3. Upload `juwa-site.zip`, extract it there, then delete the zip.
4. Check that `.htaccess` is there, then open the site.

## SSL, then the HTTPS redirect

Do these in this order. Redirecting before the certificate works locks visitors out.

1. In the control panel's SSL section, request a free certificate (Let's Encrypt on DirectAdmin,
   AutoSSL or Let's Encrypt on cPanel) for both `juwa.co.za` and `www.juwa.co.za`. If SSL is a
   separate switch for the domain, turn it on. If you can't find these, ask the host.
2. Open `https://juwa.co.za` and check there is no certificate warning.
   On DirectAdmin, if `https` shows a different page from `http`, the domain is serving
   `private_html` for SSL: set it to be a link to `public_html` (a domain setting).
3. Edit `public_html/.htaccess` and remove the `# ` from the start of the five redirect lines,
   from `<IfModule mod_rewrite.c>` to its `</IfModule>`. Leave the sentence above them commented.
4. Open `http://juwa.co.za` and check that it lands on `https://`. If it loops, comment the lines
   out again and ask the host how they detect HTTPS.

## Check on a phone

- Tap the WhatsApp button at the top, the one under the website check, and the one in the contact
  section. Each should open a chat with 081 489 2374, the last two with a message already typed.
- Visit a made-up address such as `https://juwa.co.za/nothing` to see the 404 page.
- Share the link in a WhatsApp chat and check that the preview picture appears.

## Updating later

Upload the changed files over the old ones. Browsers keep CSS and JavaScript for up to an hour,
so reload or wait before judging a change. After uploading `.htaccess` again, check that the
redirect lines are still uncommented (the copy in the repository has them commented).
