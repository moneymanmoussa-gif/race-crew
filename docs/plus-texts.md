# Race Crew Plus on the website

The first version of the app is free and has nothing to buy, so the website doesn’t mention Plus either. An app reviewer who reads about a subscription and can’t find one in the app will ask where it is.

When payments go in (see `making-money.md`), put these parts back and change the date of the terms in `site/terms.html` and `src/lib/terms.ts`, so everyone is asked to agree again.

## Terms of use: `site/terms.html`, before “Using the app”, and in the menu at the top

```html
<h2 id="plus">Race Crew Plus</h2>
<p>The app is free. Race Crew Plus is an optional subscription that adds more, and the app shows what it adds and what it costs before you buy.</p>
<ul>
<li><strong>It renews by itself.</strong> You are charged the price shown, through your Apple account, at the start of each period until you cancel.</li>
<li><strong>Free trial.</strong> If an offer has one, you are charged when it ends unless you cancel at least 24 hours before. One trial per person.</li>
<li><strong>Cancel any time.</strong> On your iPhone open Settings, tap your name, then Subscriptions. Plus stays on until the end of what you’ve paid for. Deleting the app or your account doesn’t cancel it.</li>
<li><strong>Refunds.</strong> Apple handles them at <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a>. Your rights under the law where you live stay as they are.</li>
<li><strong>Price changes.</strong> You’ll hear about one before it applies to you, and you can cancel first.</li>
</ul>
```

## Front page: `site/index.html`, the two boxes under “Free for you and your whole crew”

```html
<div class="price">
<div><h3>Free</h3><ul><li>Races, crews, friends and the map</li><li>Week-by-week training plans</li><li>Challenges, meetups and high fives</li><li>Your workouts, medals and progress</li></ul></div>
<div><h3>Race Crew Plus</h3><ul><li>A pace for every session and race-day splits</li><li>See how people just ahead of you train</li><li>Advanced plans</li><li>Half a year of progress in one chart</li></ul></div>
</div>
```

## Privacy policy: `site/privacy.html`, before “When something is reported”

```html
<h3>If you buy Race Crew Plus</h3>
<p>Apple handles the payment. We learn which offer you chose and when it ends, not your card number or billing address.</p>
```

## Support: `site/support.html`, before “How do I delete my account?”

```html
<h3>How do I cancel Race Crew Plus?</h3>
<p>On your iPhone open <strong>Settings</strong>, tap your name, then <strong>Subscriptions</strong>, then <strong>Race Crew</strong>. Deleting the app doesn’t cancel it.</p>
<h3>How do I get a refund?</h3>
<p>Apple handles refunds at <a href="https://reportaproblem.apple.com">reportaproblem.apple.com</a>.</p>
```

Also add “Cancel Plus first if you have it.” to the answer about deleting an account.
