// The drops: what's coming next, and what's already gone out.
// Edit this file; you don't need to touch drops.html.
//
// current: the drop being teased right now.
//   no:       the drop number, e.g. "001"
//   title:    the sound, scene or era it's about
//   edition: optional edition label for the flyer
//   ships:    "YYYY-MM-DD", the 1st it goes out. Leave it "" until you've picked
//             the date: the page says "date coming soon" and hides the countdown.
//   kicker:   one short line under the title
//   blurb:    a few sentences on what it's about. Tease the theme, not the contents.
//   zine:     optional tagline, intro and closer for the zine preview
//   chapters: optional chapter titles or { title, description } entries
//   contents: optional { title, tagline } cards for the rest of the envelope
//   extras:   one line about the stickers, trinkets and art, without spoilers
//   vipExtras: optional description of what VIP adds to GA
//
// past: drops that have gone out, newest first. Each one:
//   { no, title, shipped: "YYYY-MM-DD", blurb, image: "media/drops/001.jpg" (optional) }
// drafts: unnumbered concepts saved for future issues. The page doesn't render them.

window.DROPS = {
  current: {
    no: "001",
    title: "Acid Techno",
    edition: "The Founders Edition",
    ships: "",
    kicker: "Step to the rhythm",
    blurb: [
      "Our first issue dives headfirst into acid techno and the kind of hypnotic beat that keeps you on the dancefloor all night long.",
    ],
    extras: "An 8-page zine, an art print, stickers, a letter, a side quest, and a few Founders Edition goodies we’re keeping under wraps.",
    vipExtras: "Everything in GA, plus two hand-strung kandi singles (one to keep, one to trade), a trinket from the Kandi Bag, and a perler.",
    zine: {
      tagline: "8 pages of underground goodness.",
      intro: "A sound born by accident and a scene built in the shadows.",
    },
    chapters: [
      { title: "The Sound", description: "Acid techno, the TB-303, and the art of the squelch." },
      { title: "The Scene", description: "Free parties, sound systems, and a rebellion powered by repetitive beats." },
      { title: "Tune In", description: "Handpicked tracks, legendary artists, and underground discoveries." },
    ],
    contents: [
      { title: "Art Print & Stickers", tagline: "A flyer-style art print and stickers inspired by acid techno." },
      { title: "Letter", tagline: "A note from one raver to another." },
      { title: "Side Quest", tagline: "You’ll have to check your mailbox for this one." },
    ],
  },

  past: [],

  drafts: [{
    title: "Origins of Rave",
    background: "spiral",
    artwork: "images/origins-of-rave-smiley.svg",
    kicker: "Where it all started, and how it got to be what it is today.",
    blurb: [
      "Before the festivals, the wristbands and the main stages, there were basements, warehouses and fields, and a few records that changed everything.",
      "This issue goes back to the start: where rave came from, the people and places that built it, and how it travelled from those first rooms to the dancefloor you were on last weekend.",
    ],
    chapters: [
      "Before the rave",
      "The warehouse",
      "Acid",
      "Summers of love",
      "Fields and motorways",
      "Smiley faces and PLUR",
      "You are here",
    ],
    extras: "Everyone gets flyer art and stickers in old-school neon. VIP adds kandi and a few surprises.",
  }, {
    title: "Same Frequency",
    background: "frequency",
    artwork: "images/same-frequency-emblem.svg",
    stickerArtwork: "images/same-frequency-sticker-waves.svg",
    kicker: "Different people. Same frequency.",
    blurb: [
      "How something as simple as vibrating air can bring thousands of completely different people together, make them move in unison and create connections and memories that last a lifetime.",
    ],
  }],
};
