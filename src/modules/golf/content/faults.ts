import type { FaultId } from "../domain/kinds.js";
import type { Fault } from "../domain/types.js";

/**
 * The fault finder: what you see, why it happens, what to practise. Causes are ordered
 * most common first. Written for a right-handed golfer.
 */
export const FAULTS: Fault[] = [
  {
    id: "slice",
    name: { en: "Slice", no: "Slice" },
    symptom: {
      en: "The ball curves hard to the right, more the longer the club, worst with the driver.",
      no: "Ballen svinger kraftig til høyre, mer jo lengre køllen er, verst med driveren.",
    },
    basics: {
      en: "A ball curves because the club face points a different way from the path the club travels on. A slice means the face is open to the path at impact: pointing right of where the club is swinging. Where the ball starts tells you which of the two is off: it starts mostly where the face points. Starting left and curving right means the path is the main problem; starting straight or right and curving further means the face is.",
      no: "En ball svinger fordi køllebladet peker en annen vei enn banen køllen beveger seg i. En slice betyr at bladet er åpent i forhold til svingbanen i treffet: det peker til høyre for der køllen svinger. Hvor ballen starter forteller deg hvilken av de to som er feil: den starter stort sett dit bladet peker. Starter den til venstre og svinger til høyre, er svingbanen hovedproblemet; starter den rett eller til høyre og svinger videre, er det bladet.",
    },
    causes: [
      {
        id: "face-open-to-path",
        name: { en: "Face open at impact", no: "Åpent blad i treffet" },
        signs: {
          en: [
            "The ball starts straight or right of target and keeps curving right.",
            "Shots feel weak and high, often with a strike off the heel.",
            "The club face points at the sky in a short follow-through, never at the ground.",
          ],
          no: [
            "Ballen starter rett eller til høyre for målet og fortsetter å svinge til høyre.",
            "Slagene føles svake og høye, ofte med treff mot hælen.",
            "Bladet peker mot himmelen i en kort gjennomsving, aldri mot bakken.",
          ],
        },
        why: {
          en: "The forearms do not rotate through impact, so the face is still open from the backswing when it reaches the ball.",
          no: "Underarmene roterer ikke gjennom treffet, så bladet er fortsatt åpent fra baksvingen når det når ballen.",
        },
        fix: {
          en: "Let the forearms rotate so the toe of the club points up past impact.",
          no: "La underarmene rotere så tåen på køllen peker opp etter treffet.",
        },
        drills: ["toe-up-to-toe-up", "split-hand-release", "grip-check"],
      },
      {
        id: "over-the-top",
        name: { en: "Over the top", no: "Over toppen" },
        signs: {
          en: [
            "The ball starts left of target, then curves right: a pull slice.",
            "Divots point left of the target.",
            "Short irons go straight left without curving.",
          ],
          no: [
            "Ballen starter til venstre for målet og svinger så til høyre: en pull-slice.",
            "Divotene peker til venstre for målet.",
            "Korte jern går rett til venstre uten å svinge.",
          ],
        },
        why: {
          en: "The downswing starts with the shoulders spinning, which throws the club outside the line it went back on, so it cuts across the ball from out to in.",
          no: "Nedsvingen starter med at skuldrene roterer, som kaster køllen utenfor linjen den gikk bak på, så den skjærer over ballen utenfra og inn.",
        },
        fix: {
          en: "Start down by letting the arms drop while the back stays to the target a moment longer.",
          no: "Start ned ved å la armene falle mens ryggen vender mot målet et øyeblikk lenger.",
        },
        drills: ["headcover-outside", "pump-drill", "closed-stance"],
      },
      {
        id: "arms-only",
        name: { en: "Arms without the body", no: "Armene uten kroppen" },
        signs: {
          en: [
            "On video, the chest has barely turned at the top while the arms are high.",
            "The swing feels fast and handsy, and the finish is short and off balance.",
            "Slices and strikes both vary more when you try to hit harder.",
          ],
          no: [
            "På video har brystet knapt rotert på toppen mens armene er høyt oppe.",
            "Svingen føles rask og drevet av hendene, og avslutningen er kort og ute av balanse.",
            "Både slice og treff varierer mer når du prøver å slå hardere.",
          ],
        },
        why: {
          en: "When the chest stops turning, the arms have to throw the club from the top. They swing it across the ball from outside, and the hands have no time to square the face.",
          no: "Når brystet slutter å rotere, må armene kaste køllen fra toppen. De svinger den over ballen utenfra, og hendene rekker ikke å få bladet rett.",
        },
        fix: {
          en: "Turn the chest away and through, and let the arms come along with it.",
          no: "Roter brystet bort og gjennom, og la armene følge med.",
        },
        drills: ["chest-turn", "pump-drill", "posture-hold"],
      },
      {
        id: "weak-grip",
        name: { en: "Weak grip", no: "Svakt grep" },
        signs: {
          en: [
            "Looking down at address, you see one knuckle or none on your lead hand.",
            "The V between thumb and index finger points at your chin or left shoulder.",
            "You slice with every club, even short irons.",
            "The lead hand starts in the fingers but slides into the palm during the round.",
          ],
          no: [
            "Når du ser ned i oppstillingen, ser du én eller ingen knoker på den fremste hånden.",
            "V-en mellom tommel og pekefinger peker mot haken eller venstre skulder.",
            "Du slicer med alle køller, også korte jern.",
            "Fremste hånd starter i fingrene, men glir inn i håndflaten i løpet av runden.",
          ],
        },
        why: {
          en: "A grip turned towards the target makes it hard for the hands to return the face to square; it arrives open without you doing anything wrong in the swing.",
          no: "Et grep som er vridd mot målet gjør det vanskelig for hendene å få bladet rett igjen; det kommer åpent uten at du gjør noe galt i svingen.",
        },
        fix: {
          en: "Turn both hands a little away from the target, until you see two to three knuckles.",
          no: "Vri begge hender litt bort fra målet, til du ser to til tre knoker.",
        },
        drills: ["grip-check", "grip-before-round"],
      },
      {
        id: "open-alignment",
        name: { en: "Aiming left", no: "Sikter til venstre" },
        signs: {
          en: [
            "A club laid across your shoulders at address points left of the target.",
            "You aim left to allow for the slice, and the slice grows to match.",
          ],
          no: [
            "En kølle lagt over skuldrene i oppstillingen peker til venstre for målet.",
            "Du sikter til venstre for å ta høyde for slicen, og slicen vokser tilsvarende.",
          ],
        },
        why: {
          en: "The club tends to swing along the line of your shoulders. Open shoulders set an out-to-in path before the swing begins.",
          no: "Køllen svinger gjerne langs linjen til skuldrene. Åpne skuldre gir en bane utenfra og inn før svingen har begynt.",
        },
        fix: {
          en: "Set feet, hips and shoulders parallel to the target line, and trust it.",
          no: "Still føtter, hofter og skuldre parallelt med mållinjen, og stol på det.",
        },
        drills: ["alignment-sticks", "closed-stance"],
      },
      {
        id: "ball-too-far-forward",
        name: { en: "Ball too far forward", no: "Ballen for langt frem" },
        signs: {
          en: [
            "Your shoulders feel open when you set up to the ball.",
            "Irons are struck thin or with the bottom of the club as well as sliced.",
          ],
          no: [
            "Skuldrene føles åpne når du stiller deg opp til ballen.",
            "Jernslag blir toppet eller truffet med undersiden av køllen i tillegg til å slice.",
          ],
        },
        why: {
          en: "Reaching for a ball too far forward turns the shoulders open, and the club meets it after the bottom of the swing, when it is already travelling left.",
          no: "Når du strekker deg etter en ball som ligger for langt frem, åpner skuldrene seg, og køllen treffer den etter bunnen av svingen, når den allerede er på vei til venstre.",
        },
        fix: {
          en: "Put the ball back to the right place for each club: middle for short irons, inside the lead heel for the driver.",
          no: "Legg ballen tilbake på riktig sted for hver kølle: midt i stancen for korte jern, innenfor fremste hæl for driveren.",
        },
        drills: ["ball-position", "alignment-sticks"],
      },
    ],
  },
  {
    id: "hook",
    name: { en: "Hook", no: "Hook" },
    symptom: {
      en: "The ball curves hard to the left, often low and running.",
      no: "Ballen svinger kraftig til venstre, ofte lavt og med mye rull.",
    },
    basics: {
      en: "A hook is a slice the other way: the face is closed to the path at impact. It starts where the face points and curves away from the path. Many slicers start hooking when they fix the path, and that is progress: the face now needs to catch up.",
      no: "En hook er en slice motsatt vei: bladet er lukket i forhold til svingbanen i treffet. Den starter dit bladet peker og svinger bort fra banen. Mange som slicer begynner å hooke når de retter opp banen, og det er fremgang: nå må bladet ta igjen.",
    },
    causes: [
      {
        id: "strong-grip",
        name: { en: "Strong grip", no: "Sterkt grep" },
        signs: {
          en: [
            "Four knuckles showing on the lead hand at address.",
            "The ball hooks with every club, even with a short, easy swing.",
          ],
          no: [
            "Fire knoker synlige på den fremste hånden i oppstillingen.",
            "Ballen hooker med alle køller, også med en kort, rolig sving.",
          ],
        },
        why: {
          en: "Hands turned far away from the target return the face closed at impact.",
          no: "Hender som er vridd langt bort fra målet gir et lukket blad i treffet.",
        },
        fix: {
          en: "Turn the hands back towards the target until two to three knuckles show.",
          no: "Vri hendene tilbake mot målet til to til tre knoker er synlige.",
        },
        drills: ["grip-check", "hold-off-finish"],
      },
      {
        id: "in-to-out",
        name: { en: "Path too far from the inside", no: "Banen for mye innenfra" },
        signs: {
          en: [
            "The ball starts right of target and curves back left, sometimes too far.",
            "Divots point right of the target.",
          ],
          no: [
            "Ballen starter til høyre for målet og svinger tilbake til venstre, noen ganger for mye.",
            "Divotene peker til høyre for målet.",
          ],
        },
        why: {
          en: "The club swings out to the right through impact, and the hands rotate hard to save it, closing the face.",
          no: "Køllen svinger ut til høyre gjennom treffet, og hendene roterer hardt for å redde det, og lukker bladet.",
        },
        fix: {
          en: "Square your alignment and let the body keep turning through impact, so the path swings back to the target.",
          no: "Rett opp oppstillingen og la kroppen fortsette å rotere gjennom treffet, så banen svinger tilbake mot målet.",
        },
        drills: ["alignment-sticks", "hold-off-finish", "feet-together"],
      },
      {
        id: "flip",
        name: { en: "Flipping the hands", no: "Flipper med hendene" },
        signs: {
          en: [
            "Hooks get worse when you swing harder or are under pressure.",
            "Your body stops turning at impact and the hands take over.",
          ],
          no: [
            "Hookene blir verre når du svinger hardere eller er under press.",
            "Kroppen slutter å rotere i treffet og hendene tar over.",
          ],
        },
        why: {
          en: "When the body stalls, the hands overtake it and slam the face shut.",
          no: "Når kroppen stopper, tar hendene igjen den og slår bladet igjen.",
        },
        fix: {
          en: "Keep turning the chest to the target through impact, with quieter hands.",
          no: "Fortsett å rotere brystet mot målet gjennom treffet, med roligere hender.",
        },
        drills: ["hold-off-finish", "feet-together"],
      },
    ],
  },
  {
    id: "contact",
    name: { en: "Inconsistent contact", no: "Ujevne treff" },
    symptom: {
      en: "One shot flushed, the next off the toe, then a fat one: the strike moves around on the face and the ground.",
      no: "Ett slag treffes rent, det neste mot tåen, så et tungt: treffet flytter seg rundt på bladet og i bakken.",
    },
    basics: {
      en: "A clean strike needs two things: the club arriving at the same height (so the low point is just in front of the ball) and in the same place on the face. Both depend on the body keeping the distances it set up with: the grip in the hands, the posture over the ball and the chest turning so the arms do not have to steer. When strikes vary, look for whatever changes from swing to swing.",
      no: "Et rent treff krever to ting: at køllen kommer i samme høyde (så laveste punkt er rett foran ballen) og på samme sted på bladet. Begge avhenger av at kroppen beholder avstandene fra oppstillingen: grepet i hendene, holdningen over ballen og at brystet roterer så armene slipper å styre. Når treffene varierer, se etter det som endrer seg fra sving til sving.",
    },
    causes: [
      {
        id: "posture-lost",
        name: { en: "Standing up in the backswing", no: "Reiser seg i baksvingen" },
        signs: {
          en: [
            "On video from the side, your head and chest rise as the club goes back.",
            "Thin and toe strikes, with the odd fat one when you dip back down to find the ball.",
            "The knees straighten at the top.",
          ],
          no: [
            "På video fra siden stiger hodet og brystet når køllen går bakover.",
            "Toppede slag og treff mot tåen, med et og annet tungt når du dukker ned igjen for å finne ballen.",
            "Knærne strekkes på toppen.",
          ],
        },
        why: {
          en: "Standing up lifts the bottom of the swing. To hit the ball you then have to drop back down in the downswing, and you never drop exactly the same amount twice.",
          no: "Når du reiser deg, løftes bunnen av svingen. For å treffe ballen må du synke ned igjen i nedsvingen, og du synker aldri like mye to ganger.",
        },
        fix: {
          en: "Turn around the spine angle you set up with: the chest stays over the ball to the top.",
          no: "Roter rundt ryggvinkelen fra oppstillingen: brystet holdes over ballen helt til toppen.",
        },
        drills: ["posture-hold", "foot-spray", "wall-drill"],
      },
      {
        id: "grip-in-palm",
        name: { en: "Grip sliding into the palm", no: "Grepet glir inn i håndflaten" },
        signs: {
          en: [
            "The lead hand shows fewer knuckles late in the round than on the first tee.",
            "The club twists in the hand on mishits, and the glove wears in the palm.",
            "Direction and strike both drift as the round goes on.",
          ],
          no: [
            "Fremste hånd viser færre knoker sent i runden enn på første tee.",
            "Køllen vrir seg i hånden på bomslag, og hansken slites i håndflaten.",
            "Både retning og treff glir ut etter hvert som runden går.",
          ],
        },
        why: {
          en: "Held in the palm, the club sits further from the hands' hinge, so the wrists cannot set and return it the same way each time; the face and the height of the club both vary.",
          no: "Holdt i håndflaten sitter køllen lenger fra hengslet i håndleddet, så håndleddene kan ikke vinkle den og føre den tilbake likt hver gang; både bladet og høyden på køllen varierer.",
        },
        fix: {
          en: "Hold the club in the fingers of the lead hand, and check it before every full shot.",
          no: "Hold køllen i fingrene på fremste hånd, og sjekk det før hvert fulle slag.",
        },
        drills: ["grip-before-round", "grip-check"],
      },
      {
        id: "arms-steer",
        name: { en: "Arms steering the club", no: "Armene styrer køllen" },
        signs: {
          en: [
            "Strikes are better with half swings than full ones.",
            "Little chest turn at the top, and the finish stops short.",
          ],
          no: [
            "Treffene er bedre med halve svinger enn med hele.",
            "Lite rotasjon i brystet på toppen, og avslutningen stopper tidlig.",
          ],
        },
        why: {
          en: "Arms swinging on their own have to find the ball by timing. The body's turn sets the club on a repeatable arc; the arms alone do not.",
          no: "Armer som svinger alene må finne ballen med timing. Kroppens rotasjon legger køllen i en bue som kan gjentas; armene alene gjør ikke det.",
        },
        fix: {
          en: "Let the chest turn move the club, and keep the arms connected to it.",
          no: "La rotasjonen i brystet flytte køllen, og hold armene koblet til den.",
        },
        drills: ["chest-turn", "feet-together"],
      },
      {
        id: "low-point",
        name: { en: "Low point moving around", no: "Laveste punkt flytter seg" },
        signs: {
          en: [
            "Divots start behind the ball on some shots and in front on others.",
            "A line on the ground shows the club touching down in different places.",
          ],
          no: [
            "Divotene starter bak ballen på noen slag og foran på andre.",
            "En strek på bakken viser at køllen tar bakken på forskjellige steder.",
          ],
        },
        why: {
          en: "The bottom of the swing follows your weight. If the weight sometimes reaches the lead side and sometimes not, the low point moves with it.",
          no: "Bunnen av svingen følger vekten din. Kommer vekten noen ganger over på fremste side og noen ganger ikke, flytter laveste punkt seg med den.",
        },
        fix: {
          en: "Get the weight to the lead side before impact, every swing.",
          no: "Få vekten over på fremste side før treffet, hver sving.",
        },
        drills: ["line-drill", "step-drill", "foot-spray"],
      },
    ],
  },
  {
    id: "fat",
    name: { en: "Fat shots", no: "Tunge slag" },
    symptom: {
      en: "The club hits the ground before the ball: a big divot behind it and a ball that goes nowhere.",
      no: "Køllen treffer bakken før ballen: en stor divot bak den og en ball som ikke går noen vei.",
    },
    basics: {
      en: "With an iron the bottom of the swing should be just in front of the ball, so the club strikes ball first, then turf. A fat shot means the bottom came behind the ball. Usually the weight stayed back or the wrists released too early.",
      no: "Med et jern skal bunnen av svingen være rett foran ballen, så køllen treffer ballen først og så bakken. Et tungt slag betyr at bunnen kom bak ballen. Som oftest ble vekten liggende bak eller håndleddene slapp for tidlig.",
    },
    causes: [
      {
        id: "weight-back",
        name: { en: "Weight stays back", no: "Vekten blir liggende bak" },
        signs: {
          en: [
            "In the finish, more weight is on your trail foot than your lead foot.",
            "You fall back after the shot.",
          ],
          no: [
            "I avslutningen er det mer vekt på bakerste fot enn fremste.",
            "Du faller bakover etter slaget.",
          ],
        },
        why: {
          en: "The bottom of the swing is below the centre of your weight. Hang back, and it moves behind the ball.",
          no: "Bunnen av svingen er under tyngdepunktet ditt. Blir du hengende bak, flytter den seg bak ballen.",
        },
        fix: {
          en: "Move the weight to the lead side before the club reaches the ball.",
          no: "Flytt vekten over på fremste side før køllen når ballen.",
        },
        drills: ["step-drill", "towel-behind-ball", "line-drill"],
      },
      {
        id: "casting",
        name: { en: "Releasing too early", no: "Slipper for tidlig" },
        signs: {
          en: [
            "At impact, the club head is ahead of your hands, not behind them.",
            "The ball flies high and weak even when struck cleanly.",
          ],
          no: [
            "I treffet er køllehodet foran hendene, ikke bak dem.",
            "Ballen flyr høyt og svakt selv når den treffes rent.",
          ],
        },
        why: {
          en: "Throwing the club head at the ball from the top lets it reach the bottom of its arc too soon, behind the ball.",
          no: "Når du kaster køllehodet mot ballen fra toppen, når det bunnen av buen for tidlig, bak ballen.",
        },
        fix: {
          en: "Keep the wrist angle longer and feel the hands lead the club into the ball.",
          no: "Hold vinkelen i håndleddene lenger og kjenn at hendene leder køllen inn mot ballen.",
        },
        drills: ["lead-hand-chip", "towel-behind-ball", "pump-drill"],
      },
      {
        id: "fat-ball-position",
        name: { en: "Ball too far forward", no: "Ballen for langt frem" },
        signs: {
          en: ["Fat with irons but fine with wedges played from the middle of the stance."],
          no: ["Tunge slag med jern, men greit med wedger slått fra midten av stancen."],
        },
        why: {
          en: "The further forward the ball, the more the club has already reached the ground before it.",
          no: "Jo lenger frem ballen ligger, jo mer har køllen allerede nådd bakken før den.",
        },
        fix: {
          en: "Move the ball back towards the middle of your stance with irons.",
          no: "Flytt ballen tilbake mot midten av stancen med jern.",
        },
        drills: ["ball-position"],
      },
    ],
  },
  {
    id: "thin",
    name: { en: "Thin and topped shots", no: "Toppede slag" },
    symptom: {
      en: "The leading edge strikes the middle of the ball: a low, hard shot, or one that hops along the ground.",
      no: "Forkanten på køllen treffer midt på ballen: et lavt, hardt slag, eller et som hopper langs bakken.",
    },
    basics: {
      en: "Thin shots come from the same root as fat ones more often than not: the bottom of the swing is behind the ball, so the club is already rising when it gets there. Fix the low point and both faults go together.",
      no: "Toppede slag har oftere enn ikke samme rot som tunge: bunnen av svingen er bak ballen, så køllen er allerede på vei opp når den kommer dit. Fiks laveste punkt, så forsvinner begge feilene sammen.",
    },
    causes: [
      {
        id: "lifting",
        name: { en: "Trying to lift the ball", no: "Prøver å løfte ballen" },
        signs: {
          en: [
            "You lean back through impact, scooping at the ball.",
            "Your thin shots and your fat shots alternate.",
          ],
          no: [
            "Du lener deg bakover gjennom treffet og skuffer mot ballen.",
            "De toppede og de tunge slagene dine veksler.",
          ],
        },
        why: {
          en: "Scooping moves the low point behind the ball. Either the club hits the ground first, or it misses it and rises into the middle of the ball.",
          no: "Å skuffe flytter laveste punkt bak ballen. Enten treffer køllen bakken først, eller så går den klar og stiger opp i midten av ballen.",
        },
        fix: {
          en: "Hit down: the club's loft gets the ball up, not your hands.",
          no: "Slå nedover: det er loften på køllen som får ballen opp, ikke hendene dine.",
        },
        drills: ["line-drill", "towel-behind-ball", "lead-hand-chip"],
      },
      {
        id: "early-extension",
        name: { en: "Standing up through impact", no: "Reiser seg i treffet" },
        signs: {
          en: [
            "Your hips move towards the ball in the downswing and you lose your knee flex.",
            "On video, your head rises through impact.",
          ],
          no: [
            "Hoftene beveger seg mot ballen i nedsvingen og du mister knebøyen.",
            "På video stiger hodet gjennom treffet.",
          ],
        },
        why: {
          en: "Standing up raises the whole swing by a few centimetres, enough to catch the ball's equator.",
          no: "Å reise seg løfter hele svingen noen centimeter, nok til å treffe midt på ballen.",
        },
        fix: {
          en: "Keep your posture through impact: the seat stays back, the chest stays over the ball.",
          no: "Behold holdningen gjennom treffet: setet holdes bak, brystet holdes over ballen.",
        },
        drills: ["wall-drill", "feet-together"],
      },
    ],
  },
  {
    id: "shank",
    name: { en: "Shank", no: "Shank" },
    symptom: {
      en: "The ball shoots off sharply right, almost sideways, off the hosel where the shaft joins the head.",
      no: "Ballen skyter skarpt ut til høyre, nesten sidelengs, fra halsen der skaftet møter køllehodet.",
    },
    basics: {
      en: "A shank is a strike off the hosel, which means the club came closer to your feet at impact than at address. It feels like a sudden disaster, but it is close to a good shot: the fix is about a centimetre or two, so keep calm.",
      no: "En shank er et treff i halsen på køllen, som betyr at køllen kom nærmere føttene i treffet enn i oppstillingen. Det føles som en plutselig katastrofe, men det er nær et godt slag: rettelsen er en centimeter eller to, så hold roen.",
    },
    causes: [
      {
        id: "weight-on-toes",
        name: { en: "Weight moves to the toes", no: "Vekten går ut på tærne" },
        signs: {
          en: ["You feel pulled towards the ball in the downswing and finish on your toes."],
          no: ["Du føler deg dratt mot ballen i nedsvingen og avslutter på tærne."],
        },
        why: {
          en: "Moving towards the ball moves the club towards it too, so the hosel arrives where the face should be.",
          no: "Når du beveger deg mot ballen, beveger køllen seg mot den også, så halsen kommer der bladet skulle vært.",
        },
        fix: {
          en: "Keep the weight in the middle of your feet, towards the heels, through impact.",
          no: "Hold vekten midt på føttene, mot hælene, gjennom treffet.",
        },
        drills: ["two-ball-shank", "wall-drill", "feet-together"],
      },
      {
        id: "shank-path",
        name: { en: "Club swings out towards the ball", no: "Køllen svinger ut mot ballen" },
        signs: {
          en: [
            "Shanks come with a slice-like, over-the-top swing, or after trying hard to swing from the inside.",
            "The arms move away from the body in the downswing.",
          ],
          no: [
            "Shankene kommer med en slice-aktig sving over toppen, eller etter å ha prøvd hardt å svinge innenfra.",
            "Armene beveger seg bort fra kroppen i nedsvingen.",
          ],
        },
        why: {
          en: "Either way, the club's path pushes it out past where it started, and the hosel leads.",
          no: "Uansett skyver banen køllen ut forbi der den startet, og halsen kommer først.",
        },
        fix: {
          en: "Keep the arms close to the body and turn through; aim to strike towards the toe.",
          no: "Hold armene nær kroppen og roter gjennom; sikt på å treffe mot tåen.",
        },
        drills: ["tee-outside-toe", "two-ball-shank", "headcover-outside"],
      },
    ],
  },
  {
    id: "three_putt",
    name: { en: "Three-putts", no: "Treputter" },
    symptom: {
      en: "Two putts are not enough: the first stops far short or runs far past, or the short one misses.",
      no: "To putter er ikke nok: den første stopper langt kort eller ruller langt forbi, eller den korte bommer.",
    },
    basics: {
      en: "Most three-putts start with the first putt's distance, not its line: a long putt that stops two metres away is far harder to follow up than one off line by half a metre. Speed first, then line, then the short ones.",
      no: "De fleste treputter starter med lengden på den første putten, ikke linjen: en lang putt som stopper to meter unna er mye vanskeligere å følge opp enn én som er en halv meter utenfor linjen. Lengde først, så linje, så de korte.",
    },
    causes: [
      {
        id: "distance-control",
        name: { en: "Distance on long putts", no: "Lengde på lange putter" },
        signs: {
          en: [
            "Your first putts from over 8 metres often finish more than a metre and a half away.",
            "Usually short, or alternately short and long.",
          ],
          no: [
            "De første puttene dine fra over 8 meter stopper ofte mer enn halvannen meter unna.",
            "Som oftest korte, eller vekselvis korte og lange.",
          ],
        },
        why: {
          en: "Without a feel for how long a stroke sends the ball how far, every long putt is a guess.",
          no: "Uten følelse for hvor langt et slag sender ballen, er hver lange putt en gjetning.",
        },
        fix: {
          en: "Control distance with the length of the stroke at one tempo, and practise it on purpose.",
          no: "Styr lengden med lengden på slaget i ett tempo, og øv på det med vilje.",
        },
        drills: ["ladder-putting", "lag-zone"],
      },
      {
        id: "short-putts",
        name: { en: "Missing short putts", no: "Bommer på korte putter" },
        signs: {
          en: ["You lag close and still miss from a metre or less."],
          no: ["Du legger deg nært og bommer likevel fra en meter eller mindre."],
        },
        why: {
          en: "Short putts are about start line: a face a couple of degrees off at impact misses from a metre.",
          no: "Korte putter handler om startretning: et blad som er et par grader feil i treffet bommer fra en meter.",
        },
        fix: {
          en: "Train a square face with a gate, then make holing out from a metre a routine.",
          no: "Tren et rett blad med en port, og gjør det til rutine å sette dem fra en meter.",
        },
        drills: ["gate-putting", "around-the-clock", "pre-shot-routine"],
      },
      {
        id: "reading",
        name: { en: "Misreading the slope", no: "Leser hellingen feil" },
        signs: {
          en: ["Your first putts have good speed but finish well to one side of the hole."],
          no: ["De første puttene dine har god lengde, men stopper godt til siden for hullet."],
        },
        why: {
          en: "Slopes are hard to see from behind the ball, and most golfers read too little break.",
          no: "Hellinger er vanskelige å se bak ballen, og de fleste golfere leser for lite fall.",
        },
        fix: {
          en: "Read from the low side, and putt to a spot on the high line rather than the hole.",
          no: "Les fra lavsiden, og putt mot et punkt på den høye linjen i stedet for hullet.",
        },
        drills: ["read-from-low-side", "lag-zone"],
      },
    ],
  },
];

const BY_ID = new Map(FAULTS.map((fault) => [fault.id, fault]));

export function faultById(id: string): Fault | undefined {
  return BY_ID.get(id as FaultId);
}

/** Every fault and cause a drill helps with, for "helps with" on its page. */
export function faultsForDrill(drillId: string) {
  return FAULTS.flatMap((fault) =>
    fault.causes
      .filter((cause) => cause.drills.includes(drillId))
      .map((cause) => ({ fault, cause })),
  );
}

/**
 * Every drill for a fault, once each: the most common cause's drills first, each cause's
 * in its own order.
 */
export function drillsForFault(faultId: FaultId): string[] {
  return [...new Set(faultById(faultId)?.causes.flatMap((cause) => cause.drills) ?? [])];
}

/** The faults a drill helps with, once each, in the fault finder's order. */
export function faultIdsForDrill(drillId: string): FaultId[] {
  return [...new Set(faultsForDrill(drillId).map(({ fault }) => fault.id))];
}
