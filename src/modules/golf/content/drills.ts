import type { Drill } from "../domain/types.js";

/**
 * The drill library, written for a right-handed golfer. "Lead" is the side nearer the
 * target.
 */
export const DRILLS: Drill[] = [
  // SETUP

  {
    id: "grip-check",
    category: "setup",
    difficulty: 1,
    minutes: 5,
    name: { en: "Grip check", no: "Grepsjekk" },
    goal: {
      en: "A grip that lets the club face square up by itself, neither too weak nor too strong.",
      no: "Et grep som lar køllebladet bli rett av seg selv, verken for svakt eller for sterkt.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Let your lead arm hang naturally, then put the club in the fingers of that hand, not the palm.",
        "Close the hand and look down: you should see two to three knuckles, and the V between thumb and index finger should point at your right shoulder.",
        "Add the trail hand so its palm faces the target and covers the lead thumb; its V points the same way.",
        "Hold the club out in front of you: the face should point straight up, not tilted open or shut.",
        "Repeat ten times without hitting, then check the grip before every ball in your next session.",
      ],
      no: [
        "La armen nærmest målet henge naturlig, og legg køllen i fingrene på den hånden, ikke i håndflaten.",
        "Lukk hånden og se ned: du skal se to til tre knoker, og V-en mellom tommel og pekefinger skal peke mot høyre skulder.",
        "Legg til den andre hånden slik at håndflaten vender mot målet og dekker tommelen; V-en peker samme vei.",
        "Hold køllen ut foran deg: bladet skal peke rett opp, ikke vippet åpent eller lukket.",
        "Gjenta ti ganger uten å slå, og sjekk grepet før hver ball neste økt.",
      ],
    },
    watchFor: {
      en: [
        "Squeezing hard: grip pressure should be firm enough to hold on, about 4 out of 10.",
        "The grip drifting back to the old one after a few balls. Check it every time, not once.",
      ],
      no: [
        "Å klemme hardt: grepet skal være fast nok til å holde, omtrent 4 av 10.",
        "At grepet glir tilbake til det gamle etter noen baller. Sjekk det hver gang, ikke én gang.",
      ],
    },
  },
  {
    id: "grip-before-round",
    category: "setup",
    difficulty: 1,
    minutes: 5,
    name: { en: "Grip check before the round", no: "Grepsjekk før runden" },
    goal: {
      en: "A lead-hand grip that stays in the fingers for a whole round, instead of sliding into the palm by the fourth hole.",
      no: "Et grep med fremste hånd som blir i fingrene hele runden, i stedet for å gli inn i håndflaten innen fjerde hull.",
    },
    equipment: {
      en: ["A glove you can draw on, or a small sticker"],
      no: ["En hanske du kan tegne på, eller et lite klistremerke"],
    },
    steps: {
      en: [
        "Before you leave the car or the clubhouse, take your grip ten times with a wedge, slowly, as in the grip check.",
        "Each time, feel the grip run from the base of the little finger to the middle joint of the index finger, with the heel pad of the hand on top of the grip.",
        "Mark the glove where the top of the grip sits under the heel pad: a dot or a small sticker.",
        "On the course, before every full shot, look down once: two to three knuckles, and the mark where it was on the first tee.",
        "If it has slid into the palm, let go and take the grip again from the start rather than adjusting it in place.",
      ],
      no: [
        "Før du går fra bilen eller klubbhuset, tar du grepet ti ganger med en wedge, rolig, som i grepsjekken.",
        "Kjenn hver gang at grepet går fra roten av lillefingeren til midtleddet på pekefingeren, med trykkputen i hånden oppå grepet.",
        "Merk hansken der toppen av grepet ligger under trykkputen: en prikk eller et lite klistremerke.",
        "På banen ser du ned én gang før hvert fullt slag: to til tre knoker, og merket der det var på første tee.",
        "Har grepet glidd inn i håndflaten, slipper du og tar grepet på nytt fra start i stedet for å justere det der det er.",
      ],
    },
    watchFor: {
      en: [
        "Checking only on the first tee. The grip slides when you are tired or tense, late in the round.",
        "Gripping harder to stop it sliding. A tight hand slides more, not less.",
      ],
      no: [
        "Å sjekke bare på første tee. Grepet glir når du er sliten eller anspent, sent i runden.",
        "Å klemme hardere for at det ikke skal gli. En stram hånd glir mer, ikke mindre.",
      ],
    },
  },
  {
    id: "alignment-sticks",
    category: "setup",
    difficulty: 1,
    minutes: 10,
    name: { en: "Railway tracks", no: "Togskinner" },
    goal: {
      en: "Feet, hips and shoulders parallel to the target line, so you are not aiming left without knowing it.",
      no: "Føtter, hofter og skuldre parallelt med mållinjen, så du ikke sikter til venstre uten å vite det.",
    },
    equipment: { en: ["Two alignment sticks or clubs"], no: ["To alignment-pinner eller køller"] },
    steps: {
      en: [
        "Pick a target and lay one stick on the ground pointing at it, just outside the ball.",
        "Lay the second stick parallel, along your toes: two rails, one for the ball and one for your body.",
        "Set up with toes along the inner rail. Then hold a club across your thighs and across your shoulders: both should point parallel to the rails.",
        "Hit balls from this setup. After every few balls, step away and look at your line from behind.",
      ],
      no: [
        "Velg et mål og legg én pinne på bakken som peker mot det, rett utenfor ballen.",
        "Legg den andre pinnen parallelt, langs tærne: to skinner, én for ballen og én for kroppen.",
        "Still deg opp med tærne langs den indre skinnen. Hold så en kølle over lårene og over skuldrene: begge skal peke parallelt med skinnene.",
        "Slå baller fra denne oppstillingen. Gå ut og se linjen bakfra etter noen baller.",
      ],
    },
    watchFor: {
      en: [
        "Feet square but shoulders open: the shoulders matter more for the path than the feet.",
        "Aiming the body at the target. The body points parallel left of it, like the inner rail.",
      ],
      no: [
        "Føttene rette, men skuldrene åpne: skuldrene betyr mer for svingbanen enn føttene.",
        "Å sikte kroppen mot målet. Kroppen peker parallelt til venstre for det, som den indre skinnen.",
      ],
    },
  },
  {
    id: "ball-position",
    category: "setup",
    difficulty: 1,
    minutes: 5,
    name: { en: "Ball position check", no: "Sjekk ballplasseringen" },
    goal: {
      en: "The ball in the same, right place for each club, so the strike and the start line do not change with it.",
      no: "Ballen på samme, riktige sted for hver kølle, så treffet og startretningen ikke endrer seg med den.",
    },
    equipment: { en: ["Two alignment sticks"], no: ["To alignment-pinner"] },
    steps: {
      en: [
        "Lay one stick along your toes and the other at a right angle to it, pointing at the ball.",
        "Short irons: ball in the middle of your stance. Mid irons: one ball width forward of middle. Driver: inside your lead heel.",
        "Set up, then look straight down at where the cross stick meets the ball.",
        "Hit five balls with one club, then move the cross stick for the next club.",
      ],
      no: [
        "Legg én pinne langs tærne og den andre i rett vinkel på den, pekende mot ballen.",
        "Korte jern: ballen midt i stancen. Mellomjern: én ballbredde foran midten. Driver: innenfor hælen på foten nærmest målet.",
        "Still deg opp og se rett ned der tverrpinnen møter ballen.",
        "Slå fem baller med én kølle, og flytt tverrpinnen til neste kølle.",
      ],
    },
    watchFor: {
      en: [
        "Moving the ball forward to hit it higher: it opens the shoulders and sends the path left.",
        "Judging it from a tilted head: look straight down.",
      ],
      no: [
        "Å flytte ballen fremover for å slå høyere: det åpner skuldrene og sender svingbanen til venstre.",
        "Å bedømme det med hodet på skrå: se rett ned.",
      ],
    },
  },

  // DRIVING

  {
    id: "headcover-outside",
    category: "driving",
    difficulty: 2,
    minutes: 15,
    name: { en: "Headcover outside the ball", no: "Hodetrekk utenfor ballen" },
    goal: {
      en: "A downswing that comes from the inside instead of over the top.",
      no: "En nedsving som kommer innenfra i stedet for over toppen.",
    },
    equipment: { en: ["A headcover or a towel"], no: ["Et hodetrekk eller et håndkle"] },
    steps: {
      en: [
        "Set up to the ball, then put a headcover about a club head's width outside it and a little behind it, on the far side of the ball.",
        "Make slow half swings. An over-the-top downswing hits the headcover; one from the inside misses it.",
        "Start the downswing by letting your arms drop while your back stays to the target a moment longer.",
        "Build up to three-quarter and full swings once you miss it ten times in a row.",
      ],
      no: [
        "Still deg opp, og legg et hodetrekk omtrent ett køllehodes bredde utenfor ballen og litt bak den, på den andre siden av ballen.",
        "Ta rolige halvsvinger. En nedsving over toppen treffer hodetrekket; en innenfra går klar.",
        "Start nedsvingen med å la armene falle mens ryggen vender mot målet et øyeblikk lenger.",
        "Bygg opp til trekvart og hele svinger når du går klar ti ganger på rad.",
      ],
    },
    watchFor: {
      en: [
        "Missing it by swinging far out to the right and flipping the hands: the ball then hooks.",
        "Starting with full speed. The feel comes in slow swings first.",
      ],
      no: [
        "Å gå klar ved å svinge langt ut til høyre og flippe hendene: da hooker ballen.",
        "Å starte med full fart. Følelsen kommer i rolige svinger først.",
      ],
    },
  },
  {
    id: "pump-drill",
    category: "driving",
    difficulty: 2,
    minutes: 10,
    name: { en: "Pump drill", no: "Pumpeøvelse" },
    goal: {
      en: "The feel of the club dropping into the slot at the start of the downswing.",
      no: "Følelsen av at køllen faller ned i sporet i starten av nedsvingen.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Swing to the top and stop.",
        "Start down until your hands are at hip height, with the club shaft pointing behind you, then go back to the top. That is one pump.",
        "Pump twice, and on the third time swing through and hit the ball.",
        "Hit ten balls this way, then ten normal swings trying to copy the feel.",
      ],
      no: [
        "Sving til toppen og stopp.",
        "Start ned til hendene er i hoftehøyde, med skaftet pekende bak deg, og gå tilbake til toppen. Det er én pumping.",
        "Pump to ganger, og den tredje gangen svinger du gjennom og slår ballen.",
        "Slå ti baller slik, og så ti vanlige svinger der du prøver å kopiere følelsen.",
      ],
    },
    watchFor: {
      en: ["Pumping with the shoulders spinning open. The arms drop; the chest stays turned away."],
      no: ["Å pumpe med skuldrene som åpner seg. Armene faller; brystet forblir vendt bort."],
    },
  },
  {
    id: "closed-stance",
    category: "driving",
    difficulty: 1,
    minutes: 10,
    name: { en: "Trail foot back", no: "Bakerste fot bakover" },
    goal: {
      en: "Room to swing from the inside, by exaggerating it with the stance.",
      no: "Plass til å svinge innenfra, ved å overdrive det med stancen.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Set up as usual, then pull your right foot back about a foot's length.",
        "Keep your shoulders parallel to the target line or even a little closed.",
        "Hit balls with a feeling of swinging out to the right, towards first base.",
        "After ten balls, set up square again and try to keep the same path.",
      ],
      no: [
        "Still deg opp som vanlig, og trekk høyre fot omtrent en fotlengde bakover.",
        "Hold skuldrene parallelt med mållinjen eller til og med litt lukket.",
        "Slå baller med en følelse av å svinge ut mot høyre.",
        "Etter ti baller stiller du deg rett igjen og prøver å beholde samme bane.",
      ],
    },
    watchFor: {
      en: ["Shoulders opening to match the old feel, which cancels the drill."],
      no: ["At skuldrene åpner seg for å finne den gamle følelsen, som opphever øvelsen."],
    },
  },
  {
    id: "split-hand-release",
    category: "driving",
    difficulty: 2,
    minutes: 10,
    name: { en: "Split-hand release", no: "Delt grep for frigjøring" },
    goal: {
      en: "The forearms rotating through impact, so the club face closes instead of staying open.",
      no: "At underarmene roterer gjennom treffet, så køllebladet lukker seg i stedet for å forbli åpent.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Grip a mid iron with the hands a few centimetres apart.",
        "Make half swings, waist high to waist high. Feel the trail hand cross over the lead hand after impact.",
        "At the finish of each half swing, the toe of the club points up to the sky.",
        "Hit ten balls this way, then ten with a normal grip and the same rotation.",
      ],
      no: [
        "Grip et mellomjern med hendene noen centimeter fra hverandre.",
        "Ta halvsvinger, fra hofte til hofte. Kjenn at den bakerste hånden ruller over den fremste etter treffet.",
        "I avslutningen av hver halvsving peker tåen på køllen opp mot himmelen.",
        "Slå ti baller slik, og så ti med vanlig grep og samme rotasjon.",
      ],
    },
    watchFor: {
      en: [
        "Flipping the wrists upwards rather than rotating the forearms.",
        "Overdoing it: if the ball starts hooking, it has done its job.",
      ],
      no: [
        "Å flippe håndleddene oppover i stedet for å rotere underarmene.",
        "Å overdrive: begynner ballen å hooke, har øvelsen gjort jobben.",
      ],
    },
  },
  {
    id: "toe-up-to-toe-up",
    category: "driving",
    difficulty: 1,
    minutes: 10,
    name: { en: "Toe up to toe up", no: "Tå opp til tå opp" },
    goal: {
      en: "A club face that turns with the body, open on the way back and closed on the way through.",
      no: "Et kølleblad som roterer med kroppen, åpent på vei bak og lukket på vei gjennom.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Swing back until the shaft is parallel to the ground: the toe points up.",
        "Swing through to the same position on the other side: the toe points up again.",
        "Do this slowly without a ball, then hit balls with the same small swing.",
        "Count how many go straight; aim for eight out of ten before making the swing longer.",
      ],
      no: [
        "Sving bakover til skaftet er parallelt med bakken: tåen peker opp.",
        "Sving gjennom til samme posisjon på den andre siden: tåen peker opp igjen.",
        "Gjør dette rolig uten ball, og slå så baller med den samme lille svingen.",
        "Tell hvor mange som går rett; sikt på åtte av ti før du gjør svingen lengre.",
      ],
    },
    watchFor: {
      en: ["Leading face pointing at the sky on the way through: the face has stayed open."],
      no: ["At bladet peker mot himmelen på vei gjennom: da har bladet forblitt åpent."],
    },
  },
  {
    id: "feet-together",
    category: "driving",
    difficulty: 1,
    minutes: 10,
    name: { en: "Feet together", no: "Føttene samlet" },
    goal: {
      en: "Balance and tempo: a swing driven by turning, not by heaving the body at the ball.",
      no: "Balanse og tempo: en sving drevet av rotasjon, ikke av å kaste kroppen mot ballen.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Stand with your feet touching and the ball in the middle.",
        "Make three-quarter swings at about 70 % speed.",
        "Hold your finish for three seconds after every ball. If you cannot, you swung too hard.",
        "Hit ten balls, then widen your stance and keep the same tempo.",
      ],
      no: [
        "Stå med føttene inntil hverandre og ballen i midten.",
        "Ta trekvart svinger med omtrent 70 % fart.",
        "Hold avslutningen i tre sekunder etter hver ball. Klarer du ikke det, svingte du for hardt.",
        "Slå ti baller, og så bredere stance med samme tempo.",
      ],
    },
    watchFor: {
      en: ["Speeding up to make the ball go far. Distance is not the point here."],
      no: ["Å øke farten for å slå langt. Lengde er ikke poenget her."],
    },
  },
  {
    id: "hold-off-finish",
    category: "driving",
    difficulty: 2,
    minutes: 10,
    name: { en: "Hold-off finish", no: "Hold bladet i avslutningen" },
    goal: {
      en: "A face that stays square longer through impact instead of rolling shut.",
      no: "Et blad som holdes rett lenger gjennom treffet i stedet for å rulle igjen.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Make three-quarter swings with a mid iron.",
        "Through impact, feel your body keep turning to the target while the hands stay quiet.",
        "Stop at a short finish with the club face pointing at the sky, back of the lead hand facing the target.",
        "Hit ten balls; the ball should start on target and fly straight or curve slightly right.",
      ],
      no: [
        "Ta trekvart svinger med et mellomjern.",
        "Gjennom treffet kjenner du at kroppen fortsetter å rotere mot målet mens hendene er rolige.",
        "Stopp i en kort avslutning med bladet pekende mot himmelen og baksiden av den fremste hånden mot målet.",
        "Slå ti baller; ballen skal starte på mål og fly rett eller svinge litt til høyre.",
      ],
    },
    watchFor: {
      en: ["Stopping the body to hold the face: the body keeps turning, the hands do less."],
      no: ["Å stoppe kroppen for å holde bladet: kroppen roterer videre, hendene gjør mindre."],
    },
  },

  // IRONS

  {
    id: "towel-behind-ball",
    category: "irons",
    difficulty: 1,
    minutes: 10,
    name: { en: "Towel behind the ball", no: "Håndkle bak ballen" },
    goal: {
      en: "Ball first, then turf: the low point of the swing in front of the ball.",
      no: "Ballen først, så bakken: laveste punkt i svingen foran ballen.",
    },
    equipment: { en: ["A towel"], no: ["Et håndkle"] },
    steps: {
      en: [
        "Lay a folded towel about 15 cm behind the ball, along the target line.",
        "Hit half swings with a mid iron. If you hit the towel, the low point was behind the ball.",
        "Feel your weight on your lead foot at impact and the hands ahead of the ball.",
        "Once you clear it every time, move the towel to 10 cm.",
      ],
      no: [
        "Legg et brettet håndkle omtrent 15 cm bak ballen, langs mållinjen.",
        "Slå halvsvinger med et mellomjern. Treffer du håndkleet, var laveste punkt bak ballen.",
        "Kjenn vekten på foten nærmest målet i treffet og hendene foran ballen.",
        "Når du går klar hver gang, flytter du håndkleet til 10 cm.",
      ],
    },
    watchFor: {
      en: [
        "Picking the ball off the top to avoid the towel. You should still take a divot, after the ball.",
      ],
      no: [
        "Å plukke ballen fra toppen for å unngå håndkleet. Du skal fortsatt ta en divot, etter ballen.",
      ],
    },
  },
  {
    id: "line-drill",
    category: "irons",
    difficulty: 1,
    minutes: 15,
    name: { en: "Line drill", no: "Linjeøvelse" },
    goal: {
      en: "Control over where the club meets the ground: the base of fat and thin strikes alike.",
      no: "Kontroll over hvor køllen treffer bakken: grunnlaget for å unngå både tunge og toppede slag.",
    },
    equipment: {
      en: ["Spray paint, chalk or a tee to scratch a line"],
      no: ["Spraymaling, kritt eller en tee til å lage en strek"],
    },
    steps: {
      en: [
        "Draw a line on the ground at a right angle to the target line, or use a seam in a hitting mat.",
        "Without a ball, make swings that brush the ground just in front of the line, on the target side.",
        "After each swing, look at where the club first touched. Ten in a row in front is the goal.",
        "Then put balls on the line and keep the same brush: ball, then turf.",
      ],
      no: [
        "Tegn en strek på bakken i rett vinkel på mållinjen, eller bruk en skjøt i en matte.",
        "Uten ball tar du svinger som børster bakken rett foran streken, på målsiden.",
        "Se etter hvert sving hvor køllen først traff. Ti på rad foran streken er målet.",
        "Legg så baller på streken og behold den samme børstingen: ball, så bakke.",
      ],
    },
    watchFor: {
      en: ["Leaning back to lift the ball. The chest stays over the ball or slightly ahead of it."],
      no: ["Å lene seg bakover for å løfte ballen. Brystet er over ballen eller litt foran."],
    },
  },
  {
    id: "step-drill",
    category: "irons",
    difficulty: 2,
    minutes: 10,
    name: { en: "Step-through", no: "Steg gjennom" },
    goal: {
      en: "Getting the weight to the lead side before impact instead of hanging back.",
      no: "Å få vekten over på fremste side før treffet i stedet for å bli hengende igjen.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Set up with your feet together.",
        "As you swing back, step towards the target with your lead foot.",
        "Start the downswing as that foot lands, so the weight moves before the club arrives.",
        "Hit ten balls this way, then hit normally and feel the same move to the lead side.",
      ],
      no: [
        "Still deg opp med føttene samlet.",
        "Når du svinger bakover, tar du et steg mot målet med foten nærmest målet.",
        "Start nedsvingen idet den foten lander, så vekten flytter seg før køllen kommer.",
        "Slå ti baller slik, og slå så vanlig med den samme flyttingen mot fremste side.",
      ],
    },
    watchFor: {
      en: ["Lunging forward with the head. The step moves the hips, not the upper body."],
      no: ["Å kaste hodet fremover. Steget flytter hoftene, ikke overkroppen."],
    },
  },
  {
    id: "wall-drill",
    category: "irons",
    difficulty: 2,
    minutes: 10,
    name: { en: "Seat against the wall", no: "Setet mot veggen" },
    goal: {
      en: "Keeping your posture through impact, without the hips moving towards the ball.",
      no: "Å beholde holdningen gjennom treffet, uten at hoftene flytter seg mot ballen.",
    },
    equipment: { en: ["A wall, a chair or a golf bag"], no: ["En vegg, en stol eller en golfbag"] },
    steps: {
      en: [
        "Set up with your seat just touching a wall or the back of a chair, without a club.",
        "Cross your arms over your chest and turn back: the right side of your seat stays on the wall.",
        "Turn through: now the left side of your seat touches the wall instead, and your seat never leaves it.",
        "Do ten slow turns, then hit balls trying to feel the wall behind you.",
      ],
      no: [
        "Still deg opp med setet så vidt inntil en vegg eller stolrygg, uten kølle.",
        "Kryss armene over brystet og roter bakover: høyre side av setet holder seg mot veggen.",
        "Roter gjennom: nå er det venstre side av setet som berører veggen, og setet forlater den aldri.",
        "Ta ti rolige rotasjoner, og slå så baller mens du prøver å kjenne veggen bak deg.",
      ],
    },
    watchFor: {
      en: ["Standing up straight to keep contact. The knees and spine angle stay as at address."],
      no: ["Å reise seg opp for å holde kontakten. Knærne og ryggvinkelen er som i oppstillingen."],
    },
  },
  {
    id: "two-ball-shank",
    category: "irons",
    difficulty: 2,
    minutes: 10,
    name: { en: "Two balls", no: "To baller" },
    goal: {
      en: "Striking from the centre of the face rather than the hosel.",
      no: "Å treffe midt på bladet i stedet for i halsen på køllen.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Put a second ball about 3 cm inside the one you will hit, nearer to your feet.",
        "Make half swings and hit only the outer ball.",
        "If you hit the inner ball, the club came in towards your feet: feel the weight in your heels and the arms staying close to the body.",
        "Ten clean strikes in a row, then three-quarter swings.",
      ],
      no: [
        "Legg en ekstra ball omtrent 3 cm innenfor den du skal slå, nærmere føttene.",
        "Ta halvsvinger og slå bare den ytterste ballen.",
        "Treffer du den innerste, kom køllen inn mot føttene: kjenn vekten i hælene og at armene holder seg nær kroppen.",
        "Ti rene treff på rad, og så trekvart svinger.",
      ],
    },
    watchFor: {
      en: ["Standing further away to make room. Keep the setup; change the swing."],
      no: ["Å stå lenger unna for å få plass. Behold oppstillingen; endre svingen."],
    },
  },
  {
    id: "tee-outside-toe",
    category: "irons",
    difficulty: 1,
    minutes: 10,
    name: { en: "Tee outside the toe", no: "Tee utenfor tåen" },
    goal: {
      en: "Feeling where on the face you strike, and moving the strike towards the toe.",
      no: "Å kjenne hvor på bladet du treffer, og flytte treffet mot tåen.",
    },
    equipment: { en: ["A tee"], no: ["En tee"] },
    steps: {
      en: [
        "Push a tee into the ground just outside the toe of the club at address, level with the ball.",
        "Hit half swings. Hitting the ball and missing the tee means a centre or heel strike, the start.",
        "Then try to clip the tee after the ball: the strike has moved towards the toe, away from the hosel.",
        "Alternate: five balls clipping the tee, five missing it, to learn to control the strike.",
      ],
      no: [
        "Stikk en tee i bakken rett utenfor tåen på køllen i oppstillingen, på linje med ballen.",
        "Slå halvsvinger. Treffer du ballen og bommer på teen, traff du midt eller mot hælen, utgangspunktet.",
        "Prøv så å nappe teen etter ballen: treffet har flyttet seg mot tåen, bort fra halsen.",
        "Veksle: fem baller der du napper teen, fem der du bommer, for å lære å styre treffet.",
      ],
    },
    watchFor: {
      en: ["Pulling the arms in to reach the tee. Turn the body; the arms follow."],
      no: ["Å trekke inn armene for å nå teen. Roter kroppen; armene følger."],
    },
  },
  {
    id: "posture-hold",
    category: "irons",
    difficulty: 1,
    minutes: 10,
    name: { en: "Stick down the spine", no: "Pinne langs ryggen" },
    goal: {
      en: "Keeping the posture you set up with all the way to the top of the backswing, instead of standing up as you turn.",
      no: "Å beholde holdningen fra oppstillingen helt til toppen av baksvingen, i stedet for å reise seg når du roterer.",
    },
    equipment: {
      en: ["An alignment stick or a spare club"],
      no: ["En alignment-pinne eller en ekstra kølle"],
    },
    steps: {
      en: [
        "Hold a stick down your back so it touches the back of your head, between the shoulder blades and the tailbone.",
        "Bend from the hips into your golf posture without losing any of the three points.",
        "Turn slowly to the top of a backswing with the stick held there. All three points stay in contact.",
        "If the head comes off the stick, you stood up; if the tailbone does, the hips moved towards the ball.",
        "Ten slow turns, then hit five balls trying to feel the same, then ten more turns.",
      ],
      no: [
        "Hold en pinne langs ryggen så den berører bakhodet, mellom skulderbladene og halebeinet.",
        "Bøy fra hoftene ned i golfholdningen uten å miste noen av de tre punktene.",
        "Roter rolig til toppen av en baksving med pinnen der. Alle tre punktene holder kontakten.",
        "Slipper hodet pinnen, reiste du deg; slipper halebeinet, beveget hoftene seg mot ballen.",
        "Ti rolige rotasjoner, slå så fem baller og prøv å kjenne det samme, deretter ti rotasjoner til.",
      ],
    },
    watchFor: {
      en: [
        "Rounding the back to reach the stick. Bend from the hips with a straight back.",
        "Turning only the arms. The chest turns, the stick turns with it.",
      ],
      no: [
        "Å krumme ryggen for å nå pinnen. Bøy fra hoftene med rett rygg.",
        "Å bare svinge armene. Brystet roterer, og pinnen roterer med.",
      ],
    },
  },
  {
    id: "chest-turn",
    category: "irons",
    difficulty: 1,
    minutes: 10,
    name: { en: "Club across the chest", no: "Kølle over brystet" },
    goal: {
      en: "A swing powered by the chest turning, so the arms follow the body rather than doing the work on their own.",
      no: "En sving drevet av at brystet roterer, så armene følger kroppen i stedet for å gjøre jobben alene.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Take your posture and hold a club across your chest with both hands, the shaft against the collarbones.",
        "Turn back until the shaft points at the ball or just beyond it. Your back faces the target.",
        "Turn through until the shaft points past the ball on the other side and your chest faces the target.",
        "Ten slow turns each way, keeping the posture; then take your grip and make half swings where the arms only go as far as the chest takes them.",
        "Hit balls with half swings, then three-quarter swings, keeping the feeling that the chest leads and the arms come along.",
      ],
      no: [
        "Still deg opp og hold en kølle over brystet med begge hender, skaftet mot kragebeina.",
        "Roter bakover til skaftet peker på ballen eller litt forbi. Ryggen vender mot målet.",
        "Roter gjennom til skaftet peker forbi ballen på den andre siden og brystet vender mot målet.",
        "Ti rolige rotasjoner hver vei uten å miste holdningen; ta så grepet og gjør halve svinger der armene bare går så langt brystet tar dem.",
        "Slå baller med halve svinger, så trekvarts svinger, og behold følelsen av at brystet leder og armene følger med.",
      ],
    },
    watchFor: {
      en: [
        "Swaying sideways instead of turning. The head stays roughly where it started.",
        "Letting the arms race ahead again as soon as there is a ball. Start with half swings.",
      ],
      no: [
        "Å skli sidelengs i stedet for å rotere. Hodet blir omtrent der det startet.",
        "Å la armene løpe fra igjen så snart det ligger en ball der. Start med halve svinger.",
      ],
    },
  },
  {
    id: "foot-spray",
    category: "irons",
    difficulty: 1,
    minutes: 15,
    name: { en: "Foot spray on the face", no: "Fotspray på bladet" },
    goal: {
      en: "Seeing where on the face each ball was struck, so you learn what a centred strike feels like.",
      no: "Å se hvor på bladet hver ball ble truffet, så du lærer hvordan et treff midt på føles.",
    },
    equipment: {
      en: ["Foot powder spray (or dry shampoo)", "A towel"],
      no: ["Fotspray med pudder (eller tørrsjampo)", "Et håndkle"],
    },
    steps: {
      en: [
        "Spray a thin layer on the club face and let it dry for a few seconds.",
        "Hit one ball, then look at the mark: toe, heel, centre, high or low.",
        "Before you look, guess where it was. Saying it first is what trains the feel.",
        "Wipe the face, spray again, and hit the next ball. Change club or target every few balls.",
        "Note the pattern after ten balls: heel strikes go with a slice, toe and low strikes with standing up.",
      ],
      no: [
        "Spray et tynt lag på bladet og la det tørke noen sekunder.",
        "Slå én ball og se på merket: tå, hæl, midt, høyt eller lavt.",
        "Gjett hvor treffet var før du ser. Det er å si det først som trener følelsen.",
        "Tørk av bladet, spray på nytt og slå neste ball. Bytt kølle eller mål med noen få ballers mellomrom.",
        "Se på mønsteret etter ti baller: treff mot hælen hører sammen med slice, tå og lave treff med at du reiser deg.",
      ],
    },
    watchFor: {
      en: [
        "Hitting a bucket without looking. One ball, one mark, one guess.",
        "Steering the club to the centre. Swing as you would on the course and let the mark tell you.",
      ],
      no: [
        "Å slå en hel bøtte uten å se. Én ball, ett merke, én gjetning.",
        "Å styre køllen mot midten. Sving som på banen og la merket fortelle deg det.",
      ],
    },
  },

  // SHORT GAME

  {
    id: "landing-spot",
    category: "short_game",
    difficulty: 1,
    minutes: 15,
    name: { en: "Landing spot", no: "Landingspunkt" },
    goal: {
      en: "Chipping to a spot instead of to the hole, so the roll does the rest.",
      no: "Å chippe til et punkt i stedet for til hullet, så rullen gjør resten.",
    },
    equipment: { en: ["A towel"], no: ["Et håndkle"] },
    steps: {
      en: [
        "Lay a towel on the green about a metre onto it, between you and the hole.",
        "Chip with a 7 or 8 iron so the ball lands on the towel and rolls to the hole.",
        "Keep the stroke like a putt: the shoulders rock, the wrists stay quiet.",
        "Count how many finish within a club length. Move the towel for a different distance.",
      ],
      no: [
        "Legg et håndkle omtrent en meter inn på greenen, mellom deg og hullet.",
        "Chip med et 7- eller 8-jern slik at ballen lander på håndkleet og ruller til hullet.",
        "Hold slaget som en putt: skuldrene gynger, håndleddene er rolige.",
        "Tell hvor mange som stopper innenfor en køllelengde. Flytt håndkleet for en annen lengde.",
      ],
    },
    watchFor: {
      en: ["Trying to lift the ball with the wrists. The loft of the club lifts it."],
      no: ["Å prøve å løfte ballen med håndleddene. Loften på køllen løfter den."],
    },
  },
  {
    id: "lead-hand-chip",
    category: "short_game",
    difficulty: 2,
    minutes: 10,
    name: { en: "Lead hand only", no: "Bare fremste hånd" },
    goal: {
      en: "Hands ahead of the club through impact, the base of crisp chips.",
      no: "Hendene foran køllen gjennom treffet, grunnlaget for rene chipper.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Hold a wedge in your lead hand only, the trail hand behind your back.",
        "Ball slightly back of centre, weight 60 % on the lead foot.",
        "Make small chips. The back of the lead hand faces the target and stays ahead of the club head after impact.",
        "Ten one-handed, then ten with both hands and the same feeling.",
      ],
      no: [
        "Hold en wedge bare i den fremste hånden, den andre hånden bak ryggen.",
        "Ballen litt bak midten, 60 % av vekten på fremste fot.",
        "Ta små chipper. Baksiden av den fremste hånden vender mot målet og holder seg foran køllehodet etter treffet.",
        "Ti med én hånd, og så ti med begge hender og samme følelse.",
      ],
    },
    watchFor: {
      en: ["The wrist breaking down after impact, letting the club head pass the hand."],
      no: ["At håndleddet knekker etter treffet og lar køllehodet passere hånden."],
    },
  },
  {
    id: "chip-ladder",
    category: "short_game",
    difficulty: 2,
    minutes: 15,
    name: { en: "Chipping ladder", no: "Chippestige" },
    goal: {
      en: "Distance control around the green, by changing the length of the swing.",
      no: "Lengdekontroll rundt greenen, ved å endre lengden på svingen.",
    },
    equipment: { en: ["Four tees or markers"], no: ["Fire tees eller markører"] },
    steps: {
      en: [
        "Put markers on the green at 3, 6, 9 and 12 metres.",
        "Chip one ball to each marker, nearest first, then back again.",
        "Change only the length of the backswing; keep the same rhythm for every distance.",
        "Start over from the first marker every time a ball finishes more than a metre from its target.",
      ],
      no: [
        "Sett markører på greenen på 3, 6, 9 og 12 meter.",
        "Chip én ball til hver markør, nærmeste først, og så tilbake igjen.",
        "Endre bare lengden på baksvingen; hold samme rytme for hver lengde.",
        "Start på nytt fra første markør hver gang en ball stopper mer enn en meter fra målet.",
      ],
    },
    watchFor: {
      en: [
        "Making the same swing and hitting harder for longer chips: rhythm stays, length changes.",
      ],
      no: ["Å ta samme sving og slå hardere for lengre chipper: rytmen er lik, lengden endres."],
    },
  },
  {
    id: "clock-pitch",
    category: "short_game",
    difficulty: 2,
    minutes: 15,
    name: { en: "Clock pitching", no: "Klokkepitching" },
    goal: {
      en: "Three known distances with each wedge, from three backswing lengths.",
      no: "Tre kjente lengder med hver wedge, fra tre lengder på baksvingen.",
    },
    equipment: { en: ["A notebook or the phone"], no: ["En notatbok eller telefonen"] },
    steps: {
      en: [
        "Picture a clock face: the lead arm at 7:30, 9 and 10:30 o'clock at the top of the backswing.",
        "Hit five balls with each length, the same tempo for all, the finish as long as the backswing.",
        "Note the carry distance of each length.",
        "Repeat with each wedge. These are your distances inside 80 metres.",
      ],
      no: [
        "Se for deg en urskive: den fremste armen på halv åtte, ni og halv elleve på toppen av baksvingen.",
        "Slå fem baller med hver lengde, samme tempo for alle, og avslutningen like lang som baksvingen.",
        "Noter hvor langt hver lengde flyr.",
        "Gjenta med hver wedge. Dette er lengdene dine innenfor 80 meter.",
      ],
    },
    watchFor: {
      en: ["Slowing down into the ball on the short ones. Accelerate through every time."],
      no: ["Å bremse inn mot ballen på de korte. Akselerer gjennom hver gang."],
    },
  },

  // PUTTING

  {
    id: "gate-putting",
    category: "putting",
    difficulty: 1,
    minutes: 10,
    name: { en: "Putting gate", no: "Puttegate" },
    goal: {
      en: "Starting the ball on your line: the face square at impact.",
      no: "Å starte ballen på linjen: bladet rett i treffet.",
    },
    equipment: { en: ["Two tees"], no: ["To tees"] },
    steps: {
      en: [
        "On a straight putt of about 2 metres, push two tees into the green 30 cm in front of the ball, just wider than a ball apart.",
        "Putt through the gate. A ball that touches a tee started off line.",
        "Ten in a row through the gate, then narrow it.",
      ],
      no: [
        "På en rett putt på rundt 2 meter stikker du to tees i greenen 30 cm foran ballen, så vidt bredere enn en ball fra hverandre.",
        "Putt gjennom porten. En ball som treffer en tee startet utenfor linjen.",
        "Ti på rad gjennom porten, og gjør den så smalere.",
      ],
    },
    watchFor: {
      en: ["Steering the putter with the hands. Rock the shoulders and let the putter swing."],
      no: ["Å styre putteren med hendene. Gyng skuldrene og la putteren svinge."],
    },
  },
  {
    id: "ladder-putting",
    category: "putting",
    difficulty: 1,
    minutes: 15,
    name: { en: "Putting ladder", no: "Puttestige" },
    goal: {
      en: "Distance control on long putts, the main cure for three-putts.",
      no: "Lengdekontroll på lange putter, den viktigste kuren mot trepputter.",
    },
    equipment: { en: ["Four tees"], no: ["Fire tees"] },
    steps: {
      en: [
        "Put tees at 5, 10, 15 and 20 metres on a flat part of the green.",
        "Putt one ball to each tee in order. Each ball must stop past the previous one and short of the next tee.",
        "Look at the target, not the ball, during your practice strokes.",
        "Start over when a ball breaks the rule. Five rounds in a row is the goal.",
      ],
      no: [
        "Sett tees på 5, 10, 15 og 20 meter på en flat del av greenen.",
        "Putt én ball til hver tee i rekkefølge. Hver ball må stoppe forbi den forrige og før neste tee.",
        "Se på målet, ikke ballen, i prøvesvingene.",
        "Start på nytt når en ball bryter regelen. Fem runder på rad er målet.",
      ],
    },
    watchFor: {
      en: [
        "Hitting harder with a short stroke. A longer putt is a longer stroke at the same tempo.",
      ],
      no: ["Å slå hardere med et kort slag. En lengre putt er et lengre slag i samme tempo."],
    },
  },
  {
    id: "lag-zone",
    category: "putting",
    difficulty: 2,
    minutes: 15,
    name: { en: "One-metre zone", no: "Énmeterssonen" },
    goal: {
      en: "Leaving long putts close enough that the next one is easy.",
      no: "Å legge lange putter nær nok til at den neste er enkel.",
    },
    equipment: { en: ["A string or four tees"], no: ["En snor eller fire tees"] },
    steps: {
      en: [
        "Mark a circle about a metre around a hole, with tees or by eye.",
        "From 10 to 15 metres, putt three balls from three different places: uphill, downhill and across the slope.",
        "Score one point for every ball that stops inside the circle; aim for 7 of 9.",
        "Hole out every ball that misses the circle: that is the putt you will face on the course.",
      ],
      no: [
        "Merk en sirkel på omtrent en meter rundt et hull, med tees eller på øyemål.",
        "Fra 10 til 15 meter putter du tre baller fra tre ulike steder: oppover, nedover og på tvers av hellingen.",
        "Gi ett poeng for hver ball som stopper i sirkelen; sikt på 7 av 9.",
        "Putt ut hver ball som havner utenfor: det er den putten du får på banen.",
      ],
    },
    watchFor: {
      en: [
        "Aiming at the hole on downhill putts. Pick a spot short of it and let the slope do the rest.",
      ],
      no: [
        "Å sikte på hullet på nedoverputter. Velg et punkt før hullet og la hellingen gjøre resten.",
      ],
    },
  },
  {
    id: "around-the-clock",
    category: "putting",
    difficulty: 2,
    minutes: 10,
    name: { en: "Around the clock", no: "Rundt klokken" },
    goal: {
      en: "Holing the short putts you leave yourself, from every direction.",
      no: "Å sette de korte puttene du legger deg selv, fra alle retninger.",
    },
    equipment: { en: ["Six balls"], no: ["Seks baller"] },
    steps: {
      en: [
        "Put six balls in a circle a metre from the hole, like the hours on a clock.",
        "Putt them in one by one. Firm enough to finish 30 cm past the hole if it misses.",
        "Start over if you miss. When you hole all six, move the circle out to 1.5 metres.",
      ],
      no: [
        "Legg seks baller i en sirkel en meter fra hullet, som timene på en klokke.",
        "Putt dem inn én etter én. Fast nok til å ende 30 cm forbi hullet om den bommer.",
        "Start på nytt hvis du bommer. Setter du alle seks, flytter du sirkelen ut til 1,5 meter.",
      ],
    },
    watchFor: {
      en: ["Rushing between putts. Go through your routine for each one, as on the course."],
      no: ["Å stresse mellom puttene. Gå gjennom rutinen din for hver, som på banen."],
    },
  },
  {
    id: "read-from-low-side",
    category: "putting",
    difficulty: 3,
    minutes: 10,
    name: { en: "Read from the low side", no: "Les fra lavsiden" },
    goal: {
      en: "Better reads, by seeing the slope from where it is clearest.",
      no: "Bedre lesing, ved å se hellingen fra der den er tydeligst.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "On a breaking putt, walk halfway along the line to the low side and crouch.",
        "From there, look at how much the ground falls between ball and hole: the slope is clearest from below.",
        "Pick the highest point the ball must roll over, and a spot on that line just in front of the ball.",
        "Putt to the spot, not to the hole. Note whether you under- or over-read, and adjust next time.",
      ],
      no: [
        "På en putt med fall går du halvveis langs linjen til lavsiden og setter deg på huk.",
        "Se derfra hvor mye bakken faller mellom ball og hull: hellingen er tydeligst nedenfra.",
        "Velg det høyeste punktet ballen må rulle over, og et punkt på den linjen rett foran ballen.",
        "Putt mot punktet, ikke hullet. Noter om du leste for lite eller for mye, og juster neste gang.",
      ],
    },
    watchFor: {
      en: [
        "Reading too little break and then hitting firmly to straighten it: one mistake covers another.",
      ],
      no: ["Å lese for lite fall og så slå hardt for å rette den opp: én feil skjuler en annen."],
    },
  },

  // BUNKER

  {
    id: "line-in-sand",
    category: "bunker",
    difficulty: 1,
    minutes: 15,
    name: { en: "Line in the sand", no: "Strek i sanden" },
    goal: {
      en: "Entering the sand at the same spot behind the ball every time.",
      no: "Å treffe sanden på samme sted bak ballen hver gang.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Draw a line in the sand with the club, at a right angle to the target.",
        "Without a ball, swing so the club enters the sand on the line and comes out 15 cm past it.",
        "Do it ten times along the line, stepping forward each time.",
        "Then put a ball 5 cm in front of the line and make the same swing: the sand carries the ball out.",
      ],
      no: [
        "Tegn en strek i sanden med køllen, i rett vinkel på målet.",
        "Uten ball svinger du slik at køllen går ned i sanden på streken og opp igjen 15 cm forbi.",
        "Gjør det ti ganger langs streken, et steg frem hver gang.",
        "Legg så en ball 5 cm foran streken og ta samme sving: sanden bærer ballen ut.",
      ],
    },
    watchFor: {
      en: ["Stopping at impact. Swing through to a full finish; the sand slows the club for you."],
      no: ["Å stoppe i treffet. Sving gjennom til full avslutning; sanden bremser køllen for deg."],
    },
  },
  {
    id: "bunker-setup",
    category: "bunker",
    difficulty: 2,
    minutes: 10,
    name: { en: "Open face, low hands", no: "Åpent blad, lave hender" },
    goal: {
      en: "A setup that lets the club's bounce slide through the sand rather than dig.",
      no: "En oppstilling som lar køllens bounce gli gjennom sanden i stedet for å grave.",
    },
    equipment: { en: ["A sand wedge"], no: ["En sandwedge"] },
    steps: {
      en: [
        "Open the club face first, so it points slightly right of the target, then take your grip.",
        "Wriggle your feet into the sand, stance a little wider, ball forward of centre.",
        "Keep the hands low and level with the ball, not ahead of it.",
        "Hit five balls, then five with a square face, to feel how the open face slides.",
      ],
      no: [
        "Åpne bladet først, så det peker litt til høyre for målet, og ta så grepet.",
        "Grav føttene ned i sanden, litt bredere stance, ballen foran midten.",
        "Hold hendene lave og på linje med ballen, ikke foran den.",
        "Slå fem baller, og så fem med rett blad, for å kjenne hvordan det åpne bladet glir.",
      ],
    },
    watchFor: {
      en: ["Opening the face by turning the hands after gripping: open it first, then grip."],
      no: ["Å åpne bladet ved å vri hendene etter at du har grepet: åpne det først, grip så."],
    },
  },

  // MENTAL

  {
    id: "pre-shot-routine",
    category: "mental",
    difficulty: 1,
    minutes: 15,
    name: { en: "Pre-shot routine", no: "Rutine før slaget" },
    goal: {
      en: "The same steps before every shot, so pressure finds nothing new to work on.",
      no: "De samme stegene før hvert slag, så presset ikke finner noe nytt å jobbe med.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "Write down a routine of three or four steps, e.g. pick the target from behind, one practice swing, step in, two looks, go.",
        "Time it: it should take about the same number of seconds every time.",
        "On the range, do the full routine before every ball, changing club and target each time.",
        "On the course, use it on every shot, including tap-ins.",
      ],
      no: [
        "Skriv ned en rutine på tre eller fire steg, f.eks. velg målet bakfra, én prøvesving, still deg opp, to blikk, slå.",
        "Ta tiden: den skal ta omtrent like mange sekunder hver gang.",
        "På rangen gjør du hele rutinen før hver ball, og bytter kølle og mål hver gang.",
        "På banen bruker du den på hvert slag, også de korteste puttene.",
      ],
    },
    watchFor: {
      en: [
        "Adding swing thoughts while standing over the ball. Decide the shot behind it; over the ball, only the target.",
      ],
      no: [
        "Å legge til svingtanker mens du står over ballen. Bestem slaget bak den; over ballen, bare målet.",
      ],
    },
  },
  {
    id: "reset-after-bad-shot",
    category: "mental",
    difficulty: 1,
    minutes: 5,
    name: { en: "Ten-second rule", no: "Tisekundersregelen" },
    goal: {
      en: "Letting a bad shot go before it costs you the next one.",
      no: "Å slippe et dårlig slag før det koster deg det neste.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "After a bad shot, give yourself ten seconds to react: be annoyed, it is allowed.",
        "Then take one slow breath, in for four and out for six.",
        'Say one neutral fact about it ("Pushed it right, ball is in the rough"), not a judgement.',
        "Turn your attention to the next shot only: where the ball is and what it needs.",
      ],
      no: [
        "Etter et dårlig slag gir du deg selv ti sekunder til å reagere: vær irritert, det er lov.",
        "Ta så ett rolig pust, inn på fire og ut på seks.",
        "Si ett nøytralt faktum om det («Slo den til høyre, ballen ligger i roughen»), ikke en dom.",
        "Rett oppmerksomheten bare mot neste slag: hvor ballen ligger og hva den trenger.",
      ],
    },
    watchFor: {
      en: ["Analysing the swing on the course. Note it for the range; play the next shot."],
      no: ["Å analysere svingen på banen. Noter det til rangen; spill neste slag."],
    },
  },
  {
    id: "small-target",
    category: "mental",
    difficulty: 2,
    minutes: 10,
    name: { en: "Small target", no: "Lite mål" },
    goal: {
      en: "A precise target for every shot, which tightens your misses.",
      no: "Et presist mål for hvert slag, som gjør bommene dine mindre.",
    },
    equipment: { en: [], no: [] },
    steps: {
      en: [
        "For every shot, pick the smallest target you can see: a branch, a window, the left edge of a bunker.",
        "Say it out loud or in your head before you set up.",
        "Hit ten balls on the range to ten different small targets.",
        "Rate each shot only by how close it finished to its target, not by how it felt.",
      ],
      no: [
        "Velg det minste målet du kan se for hvert slag: en gren, et vindu, venstre kant av en bunker.",
        "Si det høyt eller i hodet før du stiller deg opp.",
        "Slå ti baller på rangen mot ti ulike små mål.",
        "Bedøm hvert slag bare etter hvor nær målet det endte, ikke etter hvordan det føltes.",
      ],
    },
    watchFor: {
      en: ['Picking "the fairway" as the target. It is too big to aim at.'],
      no: ["Å velge «fairwayen» som mål. Den er for stor til å sikte på."],
    },
  },
];

const BY_ID = new Map(DRILLS.map((drill) => [drill.id, drill]));

export function drillById(id: string): Drill | undefined {
  return BY_ID.get(id);
}
