# ¡Vuela, Guayaba! to TestFlight without a Mac

Your 2017 Mac can't run the Xcode version Apple now requires, so the app is built on Codemagic. Codemagic rents Macs in the cloud and has a free plan with 250 build minutes a month. One Guayaba build takes about 15 to 25 minutes, so the free plan covers about 10 builds a month.

Follow the steps in order. Each step says what to tap and what you should see. If something looks different, stop there and send Claude a screenshot.

**Never paste a key, a password or a code into the chat, an email or a document.** That includes the .p8 file and its contents, the certificate password, your Apple ID password and any verification code. You only type or upload those directly on the Apple or Codemagic website. Claude never needs them.

Part A can be done today, before Apple approves you. Part B needs the approval email from Apple.

## Part A. Do this now, before Apple approves you (about 15 minutes)

1. Open codemagic.io/signup on your computer and choose Sign up with GitHub. Sign in with the GitHub account that owns biancamar29/having-fun and allow Codemagic. If Codemagic asks whether you want a team, say no and stay on your Personal account. The free 250 minutes only exist on the Personal account.
2. On the Applications page click Add application. Choose GitHub as the place where the code lives. If biancamar29/having-fun is not in the list, click the link to configure the GitHub app, give Codemagic access to the having-fun repository, and come back to the list.
3. Pick biancamar29/having-fun. When it asks for the project type, choose Ionic Capacitor App. Click Finish: Add application. You should now see the having-fun app in Codemagic.
4. Do not start a build yet. It would fail without the Apple parts and use up minutes. Claude puts the file codemagic.yaml in the repository. After that, Codemagic shows a workflow called iOS a TestFlight when you open the app.
5. On your iPhone open the App Store, search for TestFlight and install it. It is Apple's free app for testing apps before they are in the store.
6. Create an email address just for Guayaba, for example a new Gmail. Tell Claude the address so it can replace EMAIL_PENDIENTE on the privacy and support pages. This one is fine to share because it is public.

## Part B. After Apple's approval email (about 1 hour of steps, then the build)

### Apple side

7. Go to appstoreconnect.apple.com and sign in with the same Apple ID you used to enroll. If a banner asks you to review or accept an agreement, open it and accept it. Nothing else works until the agreements are accepted.
8. Open developer.apple.com/account in a new tab and click Certificates, IDs & Profiles. Click Identifiers, then the blue plus button. Choose App IDs and click Continue. Choose App and click Continue.
9. In Description type Vuela Guayaba. In Bundle ID leave Explicit selected and type `pr.vuelaguayaba.app` exactly. Leave the capabilities as they are. Click Continue and then Register.
10. Back in App Store Connect click Apps, then the blue plus button, then New App. Check iOS. In Name type ¡Vuela, Guayaba!. In Primary Language choose Spanish (Mexico). In Bundle ID choose pr.vuelaguayaba.app from the list. In SKU type vuelaguayaba. In User Access choose Full Access. Click Create. If Apple says the name is taken, write ¡Vuela, Guayaba! PR and tell Claude.
11. In App Store Connect click Users and Access at the top, then the Integrations tab. On the left click App Store Connect API. If you see a Request Access button, click it, accept the terms, and wait until the page shows Team Keys. This can take a few minutes.
12. Under Team Keys click the plus button. In Name type Codemagic. In Access choose App Manager. Click Generate.
13. The new key appears in the list. Write down, on paper or in your notes, the Issuer ID shown above the list and the Key ID shown in the key's row. These two are not secret. Click Download next to the key. Apple lets you download it only once. A file whose name starts with AuthKey and ends with .p8 lands in your Downloads folder. Keep it on your computer and do not send it to anyone.

### Codemagic side

14. In Codemagic make sure Personal account is selected in the menu on the left, then open Settings. Go to Integrations, find Developer Portal and click Connect. If you see Manage keys instead, click that and then Add key.
15. In App Store Connect API key name type `guayaba` in lowercase. It must be exactly that word because codemagic.yaml looks for it. In Issuer ID paste the Issuer ID from step 13. In Key ID paste the Key ID. In API key choose the AuthKey .p8 file from your Downloads folder. Click Save. Now move the .p8 file to a private folder you will remember. You cannot download it again.
16. Still in Settings, open codemagic.yaml settings and then Code signing identities. Open the iOS certificates tab and click Generate certificate. In Reference name type guayaba_dist. In Certificate type choose Apple Distribution. Choose the guayaba key. Click Create certificate.
17. Codemagic offers to download the certificate and shows its password. Download it and copy the password into your notes. If the certificate already shows in the iOS certificates list, skip the rest of this step. If it does not, use Choose a .p12 file on the same tab, pick the file you just downloaded, type the password, type guayaba_dist as Reference name and click Add certificate.
18. Go back to developer.apple.com/account, Certificates, IDs & Profiles, and click Profiles, then the blue plus button. Under Distribution choose App Store Connect and click Continue. Choose pr.vuelaguayaba.app and click Continue. Choose the Apple Distribution certificate created today and click Continue. In Provisioning Profile Name type Guayaba App Store and click Generate. You do not need to download it.
19. In Codemagic, Code signing identities, open the iOS provisioning profiles tab and click Fetch profiles. Under App Store profiles check Guayaba App Store, type guayaba_appstore as its Reference name and click Download selected. In the list the profile should show a green check in the Certificate column. If it shows a warning instead, send Claude a screenshot.

### TestFlight side

20. In App Store Connect open Apps, then ¡Vuela, Guayaba!, then the TestFlight tab. On the left click Test Information. Fill in Beta App Description (one sentence about the game is enough), Feedback Email (your Guayaba email), your contact information and the Privacy Policy URL https://biancamar29.github.io/having-fun/cotorra/privacidad.html. Click Save.
21. On the left, next to Internal Testing, click the plus button. Name the group `Equipo` with a capital E, exactly like that. Codemagic adds every build to a group with that name. Add yourself as a tester with the email of your Apple ID. If you see an option for automatic distribution, turn it on.

### Build

22. In Codemagic open the having-fun app and click Start new build. Choose the branch claude/sweet-gates-f3zkx1 (not main, which is empty) and the workflow iOS a TestFlight. Click Start new build.
23. Watch the steps turn green. The longest ones are Build ipa for distribution, about 10 minutes, and Publishing, a few minutes. When the whole build is green, the app has been uploaded to Apple.
24. Apple now processes the build, which takes from 5 to 30 minutes. You get an email from App Store Connect when it is ready. If you are in the Equipo group, the TestFlight app on your iPhone shows ¡Vuela, Guayaba! with an Install button. Tap Install and play.
25. From then on, each new version is only step 22 (or nothing at all once Part C is done). The build number goes up by itself.

## Part C. Automatic builds (once, about 5 minutes)

Since December 2026 the app downloads the newest game by itself every time it opens (LIVE_UPDATES.md), so changes to the game no longer need a build. Changes to the app itself (anything in app/ or codemagic.yaml) start a build by themselves after this one-time step.

C1. In Codemagic open the having-fun app. The browser address looks like codemagic.io/app/ followed by a long code. That code is the app id. Your Payload URL is https://api.codemagic.io/hooks/ followed by that same code. Then click the Webhooks tab: if it already lists deliveries from GitHub, the webhook exists and you can skip C2.
C2. On github.com open biancamar29/having-fun, then Settings, Webhooks, Add webhook. Paste the Payload URL. Content type: application/json. Under "Which events", choose "Let me select individual events" and tick Pushes, Branch or tag creation and Pull requests. Click Add webhook.
C3. If GitHub already lists a webhook to api.codemagic.io, don't add a second one.
C4. Test: the next push that changes app/ should show up in Codemagic as a new build without you clicking anything, and in the Webhooks tab under Recent deliveries. A push that only changes cotorra/ shows up as a skipped build. That is normal: it stops after about a minute and does not upload anything.

## If something fails

26. If a step turns red in Codemagic, click it to open its log. Scroll to the bottom and send Claude a screenshot of the last lines in red. Codemagic logs never show your keys, so the screenshot is safe to send.
27. If App Store Connect sends an email saying the build has an issue, send Claude a screenshot of that email.
28. If you run out of free minutes, the next build waits until the 1st of the month. Paid minutes are optional and only needed if you build a lot.

## How long all of this takes

29. Part A takes about 15 minutes and can be done today.
30. Part B takes about an hour the first time: around 40 minutes of steps on the Apple and Codemagic websites, about 20 minutes of build and up to 30 minutes of Apple processing. After that, every new version is one click and about 45 minutes of waiting.
