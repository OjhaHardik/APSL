# Allenhouse Admissions 2027-28 landing page

Plain HTML, CSS and JavaScript. No build step, no framework.

```
index.html            the page
css/styles.css        all styles (mobile-first, responsive)
js/main.js            mobile menu + enquiry form validation/submit
api/submit.js         Vercel function: emails each enquiry to the admissions Gmail
google-apps-script/   Code.gs: copies the enquiry emails into the Google Sheet
assets/img/           logo and hero photo
package.json          the email library (nodemailer) Vercel installs for api/submit.js
.vercelignore         files kept off the Vercel deployment
submit.php, data/     old PHP handler that saved to data/enquiries.csv (PHP hosting only)
.htaccess             Apache settings for PHP hosting; Vercel ignores it
dev-server.js         local testing only (Node); never deployed
```

## How an enquiry flows

1. The form posts to `/api/submit` (`api/submit.js` on Vercel).
2. The function checks the details and emails them from the admissions Gmail
   account to itself, subject `[APSL Enquiry] Name - Class (Ref)`. Reply-To is the
   parent's email, so replying writes to the parent.
3. Every 5 minutes `google-apps-script/Code.gs`, running in that Gmail account,
   adds each new enquiry email as a row in the **Enquiries** tab of the Google
   Sheet and labels the email `APSL-saved`.

## Setup

**Gmail App Password** (admissions Gmail account): turn on 2-Step Verification at
myaccount.google.com/security, then create an App Password at
myaccount.google.com/apppasswords. Never put it in the code.

**Vercel** > Project > Settings > Environment Variables (Production and Preview):

```
GMAIL_USER          the admissions Gmail address
GMAIL_APP_PASSWORD  the 16-character App Password
```

Redeploy after changing them; a running deployment keeps the old values.

**Google Sheet**, signed in as the admissions Gmail account: create a Sheet, open
Extensions > Apps Script, replace `Code.gs` with `google-apps-script/Code.gs`, save,
pick `setup` in the function list and click Run, then allow access.

## Local testing

```
npm install
node dev-server.js          # http://localhost:5502
```

Without `GMAIL_USER` and `GMAIL_APP_PASSWORD` set in the terminal the form shows
its error message. With them set, it sends a real enquiry email.

## Google Ads tracking

`index.html` loads Google Tag Manager `GTM-TJS2VL5G`, which contains the Google Ads
tag `AW-18553695216`. The "Submit lead form" conversion is sent from `js/main.js`
only after `/api/submit` confirms the enquiry email was sent, so failed or invalid
submissions are not counted. Check it on the live site with Google Tag Assistant
(tagassistant.google.com).

## Privacy page and old links

`privacy.html` is the privacy policy linked from the form and footer (Google Ads
requires one on any page that collects phone numbers). `vercel.json` sends the old
ad link `/allenhouse/lucknow` (and anything under `/allenhouse/`) to the home page.
