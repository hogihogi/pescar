"""Makes src/species.js from the list of 200 Jurassic and Cretaceous fishes (CSV).

    python3 fish/species.py [the CSV]

Names, scientific names, features, length, age and group are taken from the CSV as they stand. Added here, by hand, are the
body plan each fish is modelled on, its colours, how rare it is, and where it lives in the game. Where: fish known from one
famous fossil site live round one kind of island (see SITES), fresh water fishes in rivers, ponds, marshes, swamps and plunge pools.
Where the CSV gives no length, OWN holds an assumed one for the game; the encyclopedia still says that the length is unknown.
"""
import csv, json, re, sys, zlib
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'ジュラ紀・白亜紀の魚200種.csv'
SITES = {'0': 'レバノンの温かい礁', '1': 'ブラジル・サンタナ層', '2': 'ドイツ・ホルツマーデンの黒い頁岩', '3': '地中海とメキシコの礁湖', '4': '北米カンザスの内海', '5': 'ドイツ・ゾルンホーフェンの礁湖', '6': 'ドイツ・ヴェストファーレンの深い海'}
IN_SCENE = {'Pholidophorus', 'Leptolepis', 'Dapedium', 'Lepidotes', 'Hypsocormus', 'Aspidorhynchus', 'Hybodus', 'Coccolepis'}  # these swim in the sea already and keep their shape from models.js

# prof: [s, half height, half width, centre]; tail: length, half span, fork, kind (1 lobed, 2 longer above); fins: start, height, length
PLANS = {
 'herring': dict(prof=[[0,.012,.010,0],[.06,.050,.032,0],[.2,.094,.048,-.003],[.42,.108,.050,-.006],[.68,.072,.034,0],[.86,.032,.015,0],[.93,.028,.008,0]], tail=[.19,.18,.5], dorsal=[.46,.13,.11], anal=[.68,.08,.10], pelvic=.06, pect=.09, eye=.024),
 'minnow': dict(prof=[[0,.010,.010,0],[.07,.044,.030,0],[.25,.078,.042,0],[.5,.076,.036,0],[.8,.034,.015,0],[.93,.027,.008,0]], tail=[.18,.16,.5], dorsal=[.54,.11,.09], anal=[.68,.08,.09], pelvic=.05, pect=.09, eye=.027),
 'salmon': dict(prof=[[0,.014,.014,0],[.07,.056,.040,0],[.22,.098,.058,0],[.45,.108,.060,0],[.68,.074,.038,0],[.86,.036,.018,0],[.94,.030,.010,0]], tail=[.19,.21,.52], dorsal=[.44,.14,.12], anal=[.70,.10,.08], pelvic=.08, pect=.13, eye=.020),
 'tuna': dict(prof=[[0,.016,.016,0],[.07,.060,.046,0],[.22,.116,.076,0],[.44,.128,.080,0],[.69,.070,.046,0],[.88,.021,.018,0],[.94,.017,.010,0]], tail=[.16,.28,.76], dorsal=[.54,.14,.10], anal=[.71,.10,.12], pelvic=.03, pect=.25, eye=.018),
 'giant': dict(prof=[[0,.045,.05,-.01],[.04,.078,.075,-.005],[.15,.112,.098,0],[.35,.128,.1,0],[.6,.09,.066,0],[.84,.032,.026,0],[.94,.024,.012,0]], tail=[.14,.24,.7], dorsal=[.52,.09,.12], anal=[.74,.05,.07], pelvic=.08, pect=.24, eye=.015, eyeAt=.098),
 'bill': dict(prof=[[0,.003,.003,.004],[.10,.011,.010,.004],[.17,.040,.032,0],[.32,.090,.060,0],[.5,.094,.060,0],[.72,.054,.034,0],[.89,.017,.015,0],[.94,.015,.009,0]], tail=[.15,.29,.8], dorsal=[.50,.15,.10], anal=[.72,.09,.10], pelvic=.04, pect=.27, eye=.014, eyeAt=.19),
 'disc': dict(prof=[[0,.018,.016,-.03],[.05,.100,.038,-.006],[.18,.250,.064,.006],[.40,.320,.072,.006],[.62,.236,.054,.004],[.80,.068,.024,0],[.93,.030,.012,0]], tail=[.21,.24,.6], dorsal=[.44,.12,.42], anal=[.52,.12,.34], pelvic=.05, pect=.12, eye=.034),
 'deep': dict(prof=[[0,.02,.015,-.02],[.05,.10,.04,0],[.2,.225,.07,.01],[.42,.285,.08,.01],[.65,.205,.06,.006],[.83,.07,.03,0],[.92,.06,.015,0]], tail=[.17,.19,.25], dorsal=[.46,.10,.36], anal=[.62,.09,.22], pelvic=.06, pect=.12, eye=.030),
 'carp': dict(prof=[[0,.02,.02,-.02],[.06,.08,.05,-.01],[.2,.150,.085,0],[.42,.172,.092,0],[.68,.114,.058,0],[.86,.060,.028,0],[.93,.055,.015,0]], tail=[.19,.19,.3], dorsal=[.52,.15,.16], anal=[.74,.10,.08], pelvic=.09, pect=.13, eye=.022),
 'needle': dict(prof=[[0,.003,.003,.002],[.15,.011,.010,.002],[.26,.026,.020,0],[.38,.040,.028,0],[.60,.042,.028,0],[.83,.023,.014,0],[.93,.018,.007,0]], tail=[.12,.12,.52], dorsal=[.74,.09,.08], anal=[.73,.09,.09], pelvic=.045, pect=.06, eye=.013, eyeAt=.255),
 'spear': dict(prof=[[0,.003,.003,.006],[.12,.012,.01,.005],[.2,.034,.026,0],[.32,.060,.038,0],[.6,.062,.038,0],[.82,.031,.018,0],[.93,.023,.008,0]], tail=[.13,.13,.55], dorsal=[.75,.08,.07], anal=[.74,.08,.07], pelvic=.05, pect=.07, eye=.014, eyeAt=.215),
 'eel': dict(prof=[[0,.008,.008,0],[.05,.024,.020,0],[.16,.034,.028,0],[.40,.035,.026,0],[.68,.028,.018,0],[.88,.015,.009,0],[.97,.006,.004,0]], tail=[.05,.03,.05], dorsal=[.22,.030,.74], anal=[.44,.026,.52], pelvic=0, pect=.045, eye=.010, eyeAt=.06),
 'hag': dict(prof=[[0,.014,.016,0],[.05,.022,.022,0],[.25,.027,.025,0],[.55,.027,.022,0],[.80,.025,.014,0],[.93,.024,.006,0],[.98,.010,.003,0]], tail=[.03,.028,.02,1], dorsal=[.80,.008,.17], anal=[.70,.008,.26], pelvic=0, pect=0, eye=.004, eyeAt=.05, bare=1),
 'sturgeon': dict(prof=[[0,.006,.010,-.012],[.08,.026,.032,-.006],[.18,.062,.054,0],[.38,.082,.062,0],[.62,.060,.042,.002],[.82,.030,.020,.008],[.96,.014,.007,.034]], tail=[.21,.18,.72,2], dorsal=[.66,.11,.11], anal=[.74,.09,.08], pelvic=.08, pect=.13, eye=.012, eyeAt=.12, bare=1),
 'coela': dict(prof=[[0,.028,.028,-.012],[.07,.080,.056,0],[.22,.130,.076,0],[.45,.138,.074,0],[.7,.098,.047,0],[.86,.062,.022,0],[.97,.021,.007,0]], tail=[.14,.13,.02,1], dorsal=[.36,.15,.12], dorsal2=[.62,.13,.06], anal=[.7,.12,.06], pelvic=.14, pect=.17, eye=.019),
 'shark': dict(prof=[[0,.02,.025,.005],[.07,.055,.055,.005],[.22,.088,.078,0],[.4,.098,.08,0],[.65,.06,.045,.005],[.84,.03,.022,.012],[.97,.016,.008,.05]], tail=[.2,.2,.8,2], dorsal=[.34,.14,.11], dorsal2=[.64,.1,.08], spine=1, anal=[.78,.06,.06], pelvic=.08, pect=.2, eye=.011, bare=1),
 'lamnid': dict(prof=[[0,.010,.012,.004],[.07,.052,.050,.004],[.22,.106,.092,0],[.42,.120,.098,0],[.66,.070,.058,0],[.86,.022,.026,.004],[.95,.016,.012,.014]], tail=[.16,.25,.74], dorsal=[.36,.15,.12], dorsal2=[.74,.03,.03], anal=[.77,.03,.03], pelvic=.06, pect=.24, eye=.011, bare=1),
 'sixgill': dict(prof=[[0,.018,.024,0],[.07,.046,.050,0],[.22,.074,.066,0],[.42,.080,.066,0],[.66,.050,.038,.004],[.84,.026,.018,.012],[.97,.013,.007,.048]], tail=[.22,.19,.82,2], dorsal=[.63,.09,.09], anal=[.70,.06,.07], pelvic=.09, pect=.16, eye=.012, bare=1),
 'goblin': dict(prof=[[0,.004,.010,.022],[.09,.016,.026,.018],[.17,.050,.042,.002],[.32,.074,.056,0],[.55,.062,.044,0],[.76,.036,.024,.004],[.96,.014,.006,.026]], tail=[.24,.13,.86,2], dorsal=[.40,.07,.08], dorsal2=[.58,.06,.07], anal=[.66,.05,.12], pelvic=.08, pect=.11, eye=.008, eyeAt=.17, bare=1),
 'carpet': dict(prof=[[0,.012,.034,-.004],[.06,.032,.060,-.002],[.20,.050,.066,0],[.42,.052,.052,0],[.66,.034,.030,.002],[.85,.021,.015,.006],[.97,.012,.006,.018]], tail=[.18,.09,.7,2], dorsal=[.52,.08,.08], dorsal2=[.68,.07,.07], anal=[.76,.04,.07], pelvic=.08, pect=.13, eye=.009, bare=1),
 'angel': dict(prof=[[0,.010,.052,0],[.06,.028,.088,0],[.15,.040,.090,0],[.27,.044,.150,0],[.42,.042,.120,0],[.62,.032,.052,0],[.82,.021,.020,0],[.96,.012,.007,-.006]], tail=[.13,.11,.4], dorsal=[.70,.06,.06], dorsal2=[.80,.05,.05], anal=[.90,.004,.02], pelvic=.12, pect=.24, eye=.009, eyeAt=.10, flat=1, bare=1),
 'ray': dict(prof=[[0,.005,.008,0],[.08,.020,.075,0],[.20,.038,.190,0],[.34,.044,.232,0],[.47,.036,.150,0],[.58,.026,.060,0],[.80,.016,.026,0],[.97,.006,.008,0]], tail=[.07,.040,.1,1], dorsal=[.70,.055,.06], dorsal2=[.82,.045,.05], anal=[.95,.002,.02], pelvic=.09, pect=0, eye=.010, eyeAt=.17, flat=1, bare=1),
 'sawray': dict(prof=[[0,.004,.012,0],[.14,.009,.020,0],[.27,.016,.028,0],[.33,.026,.080,0],[.42,.038,.135,0],[.54,.036,.090,0],[.70,.024,.042,0],[.95,.010,.010,0]], tail=[.12,.10,.35], dorsal=[.60,.08,.07], dorsal2=[.76,.07,.06], anal=[.92,.003,.02], pelvic=.09, pect=.12, eye=.008, eyeAt=.36, flat=1, bare=1, saw=.27),
 'chim': dict(prof=[[0,.012,.016,-.010],[.06,.060,.050,0],[.18,.102,.070,0],[.34,.092,.058,0],[.55,.052,.030,0],[.78,.020,.010,0],[.98,.003,.002,0]], tail=[.08,.03,.0,1], dorsal=[.22,.17,.10], dorsal2=[.40,.045,.46], spine=1, anal=[.68,.03,.24], pelvic=.11, pect=.24, eye=.022, bare=1),
 'lung': dict(prof=[[0,.030,.034,-.012],[.06,.062,.056,-.004],[.2,.092,.072,0],[.42,.098,.070,0],[.66,.078,.044,0],[.84,.048,.018,0],[.97,.014,.005,0]], tail=[.17,.10,.02,1], dorsal=[.46,.09,.46], anal=[.72,.07,.22], pelvic=.09, pect=.15, eye=.014, eyeAt=.085),
 'bichir': dict(prof=[[0,.014,.022,0],[.05,.040,.042,0],[.18,.060,.054,0],[.45,.064,.052,0],[.72,.054,.036,0],[.88,.040,.018,0],[.97,.022,.006,0]], tail=[.12,.075,.02,1], dorsal=[.28,.07,.02], finlets=11, anal=[.80,.07,.05], pelvic=.05, pect=.11, eye=.010, eyeAt=.07),
 'gar': dict(prof=[[0,.007,.009,0],[.13,.015,.014,0],[.21,.038,.032,0],[.36,.055,.044,0],[.62,.055,.042,0],[.84,.034,.020,0],[.94,.028,.010,.004]], tail=[.14,.10,.05,1], dorsal=[.76,.09,.08], anal=[.75,.09,.08], pelvic=.06, pect=.08, eye=.012, eyeAt=.20),
 'bowfin': dict(prof=[[0,.018,.022,0],[.06,.056,.046,0],[.2,.082,.060,0],[.46,.086,.060,0],[.72,.066,.038,0],[.88,.046,.018,0],[.95,.036,.009,0]], tail=[.15,.10,.03,1], dorsal=[.38,.08,.46], anal=[.68,.08,.10], pelvic=.07, pect=.11, eye=.015, eyeAt=.085),
 'sail': dict(prof=[[0,.014,.014,-.012],[.06,.060,.038,-.006],[.2,.112,.054,.006],[.42,.116,.054,.006],[.68,.074,.034,0],[.86,.040,.018,0],[.93,.035,.011,0]], tail=[.18,.17,.4], dorsal=[.30,.27,.32], anal=[.70,.09,.07], pelvic=.08, pect=.12, eye=.024),
 'longfin': dict(prof=[[0,.014,.014,-.006],[.06,.052,.038,0],[.2,.088,.052,0],[.45,.092,.050,0],[.70,.068,.032,0],[.87,.046,.018,0],[.94,.038,.010,0]], tail=[.17,.13,.05,1], dorsal=[.20,.15,.66], anal=[.70,.09,.08], pelvic=.07, pect=.11, eye=.025),
 'twofin': dict(prof=[[0,.014,.014,-.008],[.06,.058,.040,0],[.2,.112,.056,.004],[.42,.118,.054,.004],[.68,.078,.036,0],[.86,.044,.019,0],[.93,.038,.011,0]], tail=[.18,.16,.4], dorsal=[.28,.17,.14], dorsal2=[.54,.12,.20], anal=[.68,.10,.08], pelvic=.08, pect=.12, eye=.027),
 'icht': dict(prof=[[0,.012,.010,.010],[.06,.050,.032,.004],[.2,.092,.044,-.004],[.42,.102,.046,-.006],[.68,.070,.032,0],[.86,.030,.014,0],[.93,.026,.008,0]], tail=[.21,.23,.7], dorsal=[.66,.09,.09], anal=[.60,.11,.26], pelvic=.05, pect=.13, eye=.022),
 'tarpon': dict(prof=[[0,.022,.018,.012],[.05,.066,.040,.004],[.18,.108,.058,-.004],[.40,.116,.060,-.006],[.68,.078,.040,0],[.87,.030,.017,0],[.94,.025,.010,0]], tail=[.20,.26,.72], dorsal=[.66,.10,.08], anal=[.62,.10,.22], pelvic=.05, pect=.16, eye=.016),
 'lance': dict(prof=[[0,.004,.004,-.034],[.05,.020,.016,-.022],[.10,.056,.034,-.004],[.22,.080,.044,0],[.44,.082,.044,0],[.70,.054,.030,0],[.88,.024,.013,0],[.94,.020,.008,0]], tail=[.19,.22,.72], dorsal=[.62,.10,.09], anal=[.62,.09,.20], pelvic=.05, pect=.13, eye=.018, eyeAt=.13),
 'pike': dict(prof=[[0,.012,.014,0],[.08,.038,.030,0],[.20,.066,.044,0],[.42,.072,.046,0],[.68,.050,.030,0],[.86,.026,.015,0],[.94,.021,.009,0]], tail=[.17,.18,.6], dorsal=[.44,.12,.13], anal=[.72,.08,.09], pelvic=.07, pect=.11, eye=.019, eyeAt=.125),
 'knife': dict(prof=[[0,.016,.014,.016],[.06,.062,.036,.004],[.2,.112,.048,-.010],[.40,.106,.040,-.006],[.65,.064,.022,.006],[.86,.028,.009,.016],[.97,.008,.003,.022]], tail=[.05,.025,.0,1], dorsal=[.56,.07,.05], anal=[.34,.055,.62], pelvic=.03, pect=.13, eye=.020),
 'flying': dict(prof=[[0,.012,.012,0],[.07,.046,.036,0],[.22,.072,.050,0],[.45,.070,.044,0],[.72,.042,.024,0],[.88,.020,.012,0],[.94,.017,.008,0]], tail=[.18,.18,.62], dorsal=[.46,.16,.12], anal=[.70,.09,.08], pelvic=.20, pect=.42, eye=.028),
 'sword': dict(prof=[[0,.002,.002,-.02],[.20,.008,.006,-.012],[.36,.034,.022,0],[.46,.142,.046,.010],[.60,.176,.050,.010],[.75,.116,.036,.004],[.87,.032,.014,0],[.95,.024,.008,0]], tail=[.14,.14,.5], dorsal=[.62,.08,.20], anal=[.68,.09,.16], pelvic=0, pect=.09, eye=.024, eyeAt=.42, horns=[.50, -1]),
 'ribbon': dict(prof=[[0,.05,.016,.05],[.08,.20,.030,.04],[.28,.52,.044,.02],[.50,.62,.046,0],[.70,.42,.036,-.01],[.86,.13,.018,0],[.95,.05,.009,0]], tail=[.17,.17,.4], dorsal=[.60,.09,.26], anal=[.60,.09,.26], pelvic=0, pect=.10, eye=.045, eyeAt=.17),
 'horned': dict(prof=[[0,.024,.040,-.02],[.06,.080,.094,-.006],[.18,.140,.120,.010],[.34,.128,.086,.010],[.58,.072,.036,.004],[.80,.034,.016,0],[.93,.026,.009,0]], tail=[.15,.13,.3], dorsal=[.52,.08,.24], anal=[.60,.07,.20], pelvic=0, pect=.10, eye=.024, horns=[.24, 1]),
 'squirrel': dict(prof=[[0,.022,.018,-.02],[.05,.088,.044,-.006],[.2,.180,.068,.004],[.40,.204,.070,.004],[.64,.130,.046,0],[.82,.050,.022,0],[.92,.042,.012,0]], tail=[.20,.20,.55], dorsal=[.32,.14,.38], anal=[.60,.12,.18], pelvic=.10, pect=.14, eye=.036),
}
HUES = {
 'silver': [[.04,.17,.30],[.60,.76,.82],[.95,.97,.96],[.15,.45,.58],.8], 'steel': [[.02,.06,.15],[.18,.34,.50],[.86,.90,.93],[.05,.14,.28],.45], 'green': [[.03,.13,.10],[.32,.54,.38],[.88,.93,.82],[.07,.27,.18],.5],
 'gold': [[.22,.12,.03],[.74,.50,.14],[.94,.84,.55],[.42,.20,.05],.5], 'olive': [[.07,.08,.035],[.36,.36,.17],[.84,.78,.54],[.18,.17,.07],.25], 'bronze': [[.11,.06,.03],[.44,.28,.13],[.80,.66,.45],[.22,.12,.05],.3],
 'red': [[.28,.05,.03],[.72,.26,.14],[.95,.70,.48],[.86,.50,.16],.45], 'violet': [[.08,.04,.16],[.42,.30,.55],[.88,.80,.90],[.85,.62,.20],.6], 'teal': [[.02,.14,.17],[.16,.60,.62],[.90,.95,.86],[.96,.62,.14],.65],
 'coral': [[.35,.10,.06],[.90,.48,.24],[.97,.86,.66],[.98,.92,.80],.45], 'yellow': [[.36,.25,.03],[.90,.70,.14],[.97,.93,.66],[.08,.14,.24],.5], 'gray': [[.10,.12,.14],[.32,.36,.39],[.82,.84,.83],[.16,.18,.20],.12],
 'sand': [[.26,.19,.11],[.52,.42,.28],[.84,.78,.66],[.36,.26,.15],.08], 'black': [[.015,.016,.022],[.07,.08,.11],[.25,.27,.32],[.30,.42,.60],.4], 'pink': [[.30,.14,.16],[.70,.44,.44],[.93,.80,.76],[.50,.26,.28],.1],
}
# How a fish is coloured by the place it lives in. Open water: dark back, silver flank that mirrors the water, white belly (sardine, mackerel, tuna).
# Sunlit shallows: vivid patterns. Reef and rocks: red and orange. Deep sea: red, which looks black down there, or black outright, some with lights.
# A look: back, flank, belly, the line between back and flank, mirror (0-1), pattern, colour of the pattern.
# A pattern: kind, how many to a body length, strength. Kinds: 1 mackerel bars on the back, 2 a row of dots (sardine), 3 upright bars, 4 stripes along the body, 5 spots, 6 hind part in another colour, 7 a net, 8 lights along the belly
FRESH = set('rpmwf')
FLOOR = {'angel', 'ray', 'carpet', 'sawray', 'hag'}
SHARKS = {'shark', 'sixgill', 'lamnid', 'goblin', 'chim'}
SHALLOW = {'disc', 'deep', 'squirrel', 'ribbon', 'sail', 'twofin', 'longfin'}
ROCKY = {'coela', 'carp', 'sword', 'horned', 'bowfin', 'gar', 'eel'}
BACK = {'silver': [.012, .085, .165], 'steel': [.008, .028, .095], 'green': [.010, .090, .062], 'teal': [.008, .110, .135], 'gray': [.045, .056, .070], 'violet': [.035, .026, .130], 'bronze': [.070, .044, .024], 'gold': [.090, .070, .018], 'black': [.007, .009, .015], 'olive': [.040, .052, .018], 'red': [.150, .024, .016], 'coral': [.170, .040, .022], 'sand': [.100, .078, .046], 'yellow': [.120, .090, .014], 'pink': [.130, .050, .055]}
VIVID = {  # by the colour in the table below
 'yellow': ([.72, .42, .02], [.96, .70, .04], [.98, .90, .46], [.90, .52, .02], [3, 4.2, .92], [.012, .014, .035]),
 'coral': ([.70, .13, .015], [.94, .27, .025], [.98, .50, .13], [.98, .42, .06], [3, 3.1, .95], [.95, .95, .92]),
 'violet': ([.16, .015, .34], [.38, .035, .62], [.60, .16, .72], [.52, .06, .70], [6, .56, .96], [.98, .74, .03]),
 'teal': ([.006, .16, .30], [.012, .48, .56], [.10, .72, .66], [.02, .40, .60], [4, 5, .90], [.98, .40, .03]),
 'red': ([.52, .025, .012], [.84, .062, .022], [.97, .46, .30], [.92, .14, .04], [5, 13, .85], [.30, .74, .98]),
 'gold': ([.66, .30, .012], [.95, .50, .03], [.98, .82, .40], [.98, .62, .06], [4, 6, .85], [.02, .16, .72]),
 'green': ([.012, .20, .10], [.055, .56, .20], [.42, .86, .50], [.03, .48, .36], [7, 11, .75], [.88, .07, .30]),
 'silver': ([.84, .62, .05], [.93, .93, .88], [.97, .97, .94], [.95, .82, .20], [3, 2.5, .96], [.010, .010, .016]),
 'olive': ([.10, .13, .02], [.44, .46, .07], [.90, .86, .50], [.30, .34, .04], [5, 10, .80], [.02, .36, .74]),
 'bronze': ([.36, .10, .02], [.74, .28, .05], [.95, .72, .42], [.60, .18, .03], [3, 5, .75], [.12, .02, .015]),
 'steel': ([.006, .018, .30], [.016, .080, .74], [.14, .40, .95], [.01, .05, .55], [6, .62, .96], [.98, .80, .04]),
}
RUDDY = {'red': [.80, .070, .026], 'coral': [.92, .26, .040], 'gold': [.88, .38, .035], 'bronze': [.52, .13, .034], 'olive': [.60, .20, .035], 'yellow': [.92, .46, .040], 'silver': [.86, .30, .20], 'gray': [.48, .16, .085], 'black': [.42, .052, .026]}
OWN_LOOK = {  # what the list itself says about a fish
 11: dict(back=[.010, .010, .013], side=[.040, .038, .044], belly=[.20, .18, .16], stripe=[.09, .08, .10], mir=.35, pat=None),  # black, shining scales
 28: dict(mir=1),  # silvery
 63: dict(pat=[4, 2.2, .35], ink=[.16, .17, .15]),  # three rows of very tall scales
 149: dict(pat=[8, 17, 1], ink=[.22, .74, 1]),  # traces of light organs
 176: dict(pat=[7, 13, .70], ink=[.010, .045, .050]),  # large scales with a net pattern
}


def zone(plan, at):
    if set(at) <= FRESH: return 'fresh'
    if plan in FLOOR: return 'floor'
    if '6' in at and plan not in SHARKS: return 'deep'
    if plan in SHARKS: return 'shark'
    if plan in SHALLOW: return 'reef'
    if plan in ROCKY: return 'rock'
    return 'open'


def look(no, plan, at, hue, bare, n):
    """Colours, mirror and pattern of one fish. n: a number of its own, for everything left to chance."""
    H, z = HUES[hue], zone(plan, at); tint = lambda a, b, t: [x + (y - x) * t for x, y in zip(a, b)]
    if z == 'reef' or z == 'open' and hue in ('coral', 'yellow', 'red') or z == 'open' and plan in ('minnow', 'salmon') and set(at) & set('035') and hue in ('violet', 'gold', 'teal', 'bronze'):
        b, s, w, l, pat, ink = VIVID.get(hue, VIVID['gold']); f = 1 + ((n >> 3) % 9 - 4) * .05
        o = dict(back=b, side=s, belly=w, stripe=l, mir=.12, pat=[pat[0], round(pat[1] * (f if pat[0] != 6 else 1), 2), pat[2]], ink=ink)
    elif z == 'open':
        m = {'giant': .22, 'bill': .60, 'tuna': .72, 'pike': .72, 'flying': .80, 'tarpon': .95}.get(plan, .92); m *= .55 if hue == 'black' else 1
        pat = {'herring': [2, 11, .70], 'minnow': [2, 9, .45] if n % 2 else None, 'icht': [1, 13, .75], 'lance': None, 'salmon': [1, 11, .60] if n % 3 else None, 'tuna': [1, 17, .55] if n % 2 else None, 'pike': [3, 9, .30], 'giant': [5, 16, .30] if no != 58 else None}.get(plan)
        o = dict(back=BACK[hue], side=tint([.64, .72, .76], H[1], .22 if m > .5 else .62), belly=tint([.95, .97, .97], H[2], .12), stripe=tint(BACK[hue], [.10, .42, .60], .5), mir=m, pat=pat, ink=[x * .55 for x in BACK[hue]])
    elif z == 'rock':
        c = RUDDY.get(hue, RUDDY['coral']); o = dict(back=[x * .42 for x in c], side=c, belly=tint(c, [.97, .74, .56], .72), stripe=[min(1, x * 1.25) for x in c], mir=.15, pat=[[5, 12, .60], [3, 5, .40], [7, 9, .45]][n % 3], ink=[[.96, .80, .62], [x * .22 for x in c], [x * .30 for x in c]][n % 3])
    elif z == 'deep':
        if hue in ('red', 'bronze', 'gold', 'violet', 'coral'): c = [.70, .036, .020] if n % 2 else [.86, .15, .028]; o = dict(back=[x * .45 for x in c], side=c, belly=tint(c, [.95, .42, .26], .35), stripe=[x * .8 for x in c], mir=.10, pat=None, ink=c)
        elif hue == 'silver': o = dict(back=[.006, .010, .020], side=[.50, .58, .64], belly=[.62, .68, .72], stripe=[.02, .05, .10], mir=1, pat=[8, 13, .9], ink=[.30, .82, 1])
        else: o = dict(back=[.0045, .005, .0075], side=[.012, .0135, .020], belly=[.022, .025, .036], stripe=[.020, .026, .044], mir=.06, pat=[8, 9 + n % 7, .9] if n % 3 else None, ink=[[.22, .74, 1], [.42, 1, .62], [.75, .55, 1]][n % 3])
    elif z == 'shark': o = dict(back=H[0], side=H[1], belly=tint([.93, .94, .93], H[2], .25), stripe=H[3], mir=.05, pat=[3, 8, .38] if no in (77, 44) else [5, 15, .30] if no == 36 else None, ink=[x * .45 for x in H[0]])
    elif z == 'floor': o = dict(back=H[0], side=H[1], belly=H[2], stripe=H[3], mir=0, pat=None if plan == 'hag' else [[5, 17, .55], [7, 10, .40], [5, 11, .60]][n % 3], ink=[[x * .35 for x in H[0]], [x * .5 for x in H[0]], [min(1, x * 1.7) for x in H[1]]][n % 3])
    else: o = dict(back=tint(H[0], BACK[hue], .4), side=H[1], belly=tint(H[2], [.93, .94, .88], .4), stripe=H[3], mir=.80 if hue in ('silver', 'steel') else .30, pat=[None, [5, 15, .55], [3, 7, .42], [1, 10, .60]][n % 4] if not bare else None, ink=[x * .5 for x in BACK[hue]])
    o.update(OWN_LOOK.get(no, {})); return o


# number, plan, where (S open sea, 0-6 islands, r river, p pond, m marsh, w swamp, f plunge pool), colour, own touches: h w height and width, * stars, anything else replaces the plan's value
TABLE = """
1 giant S steel *5
2 tuna 2 steel
3 tuna 2 gray h.9
4 tuna 2 bronze h.72
5 giant 5 green h.75
6 tuna S steel
7 tuna 5 steel h.95
8 tuna 2 silver h.66
9 deep S violet
10 deep 2 gold
11 carp Sr black
12 deep 5 olive h.92
13 disc 5 yellow h1.12 tail=[.22,.27,.72]
14 disc 5 coral *5 tail=[.18,.21,.45]
15 spear S silver
16 salmon S red
17 salmon 5 bronze h.78 bare=1
18 salmon 5 teal h1.05
19 minnow 5 gold h1.08 tail=[.17,.15,.25,2]
20 sail 5 green h.80 dorsal=[.36,.20,.30]
21 longfin 5 coral
22 minnow 2 bronze h1.12
23 needle 2 olive
24 sturgeon 2 gray *5
25 minnow wp bronze
26 herring S silver
27 minnow 5 silver h.92
28 herring S silver
29 herring S5 silver h.82
30 icht 5 silver
31 icht 5 teal
32 minnow S silver h1.05
33 minnow 5 violet h.80
34 coela 2 black *5
35 shark S gray
36 shark S bronze h1.12 w1.12 *5
37 shark 2 black h1.10 w1.14 *5
38 carpet 5 sand *3
39 sixgill 5 gray *5
40 angel 5 sand *4
41 ray 5 sand
42 ray 5 bronze w.88 *4 eyeAt=.24 prof=[[0,.004,.006,0],[.16,.014,.032,0],[.30,.036,.165,0],[.42,.040,.195,0],[.53,.034,.120,0],[.62,.024,.052,0],[.82,.015,.024,0],[.97,.006,.008,0]]
43 ray 5 violet w1.18 *4
44 shark 2 gray h.84 w.84 *3
45 chim 2 gray *4
46 salmon 2 green h.86
47 tarpon 4 steel *5
48 tarpon 4 silver h.84 *5
49 tarpon 4 teal h1.06
50 lance 4 steel
51 lance 4 green
52 icht 1 silver h.96
53 salmon 4 steel h1.12 tail=[.17,.25,.68]
54 pike 4 green h1.10
55 pike 4 olive h.86 prof=[[0,.007,.012,0],[.12,.030,.026,0],[.24,.058,.040,0],[.44,.062,.042,0],[.70,.044,.028,0],[.87,.024,.014,0],[.94,.020,.008,0]] eyeAt=.17
56 pike 4 bronze h.72 *5
57 bill 4 steel *5
58 giant 4 black *5
59 giant 4 gray h1.08 *4
60 deep 4 yellow h1.05 dorsal=[.24,.20,.52] tail=[.19,.24,.6]
61 eel 4 olive *3
62 needle S silver prof=[[0,.003,.003,.002],[.20,.010,.009,.002],[.34,.018,.015,0],[.42,.036,.026,0],[.58,.042,.028,0],[.82,.024,.014,0],[.93,.018,.007,0]] eyeAt=.355
63 spear 1 gold
64 gar 1 bronze
65 carp 1r gold h.94 dorsal=[.60,.12,.11]
66 disc 1 yellow h1.06 tail=[.20,.29,.68]
67 disc 1 coral tail=[.17,.17,.05,1]
68 bowfin 1 olive h1.05 dorsal=[.50,.11,.12] *4
69 twofin 1 red h.78 tail=[.19,.16,.5,2]
70 disc 1 violet h.84 dorsal=[.30,.24,.46] anal=[.44,.22,.34] pelvic=0
71 carp 1 silver h.92 dorsal=[.40,.30,.12] anal=[.66,.22,.09] eye=.034 *3
72 herring 1 green h.80 w1.25 anal=[.76,.07,.07]
73 salmon 1 silver h1.08 tail=[.20,.24,.66]
74 carp 1 gray h.84 dorsal=[.46,.17,.09]
75 coela 1r bronze h1.06 *5
76 coela 1 olive h.94 *4
77 shark 1 sand h.78 w1.05 *4
78 sword 0 red *4
79 sword 0 coral h1.12 *3
80 ribbon 0 yellow *5
81 horned 0 bronze *3
82 disc 0 teal h.88 horns=[.34,1] *3
83 pike 0 black h1.30 eye=.024 *3
84 needle 0 silver h.70 prof=[[0,.002,.002,0],[.16,.007,.007,0],[.26,.020,.016,0],[.40,.027,.021,0],[.62,.026,.020,0],[.84,.015,.010,0],[.94,.011,.006,0]]
85 flying 0 steel *3
86 salmon 0 coral h.78 dorsal=[.32,.36,.12] eye=.026 *2
87 squirrel 0 red dorsal=[.30,.24,.30] pelvic=.22 *2
88 disc 0 violet h.76 dorsal=[.26,.34,.46] anal=[.46,.13,.38] *3
89 coela 0 gold *4
90 bill 0 steel h.86 *4
91 herring 0 silver h1.55 dorsal=[.40,.40,.12] *2
92 hag 0 pink *4
93 lamnid 4 gray *5
94 lamnid 4 sand w1.1 *5
95 lamnid 4 bronze h1.14 w1.16 *5
96 lamnid 4 steel h.82 w.82 tail=[.20,.20,.76,2] *4
97 goblin 0 pink *5
98 ray 0 violet w1.12 prof=[[0,.008,.030,0],[.07,.024,.150,0],[.20,.040,.262,0],[.36,.044,.284,0],[.52,.036,.210,0],[.62,.020,.050,0],[.80,.009,.012,0],[.97,.004,.004,0]] dorsal=[.93,.002,.02] dorsal2=[.94,.002,.02] *3
99 sawray 0 sand *4
100 chim 6 steel h1.08 *4
101 minnow p gold dorsal=[.64,.10,.10] anal=[.64,.10,.14]
102 sturgeon rm gray h1.06
103 sturgeon f black dorsal=[.42,.10,.34] *4
104 sturgeon r olive tail=[.19,.17,.45] bare=0 prof=[[0,.005,.012,-.010],[.12,.016,.028,-.006],[.22,.054,.048,0],[.40,.074,.056,0],[.62,.056,.040,0],[.82,.030,.020,.002],[.95,.018,.009,.008]] eyeAt=.17
105 sturgeon m bronze
106 sturgeon r sand h.92
107 sturgeon m gray h.94 *3
108 minnow p green h1.12 dorsal=[.66,.10,.09] anal=[.60,.09,.20]
109 icht r silver h.86
110 herring p silver h1.45
111 minnow r teal h.86
112 bowfin pm olive
113 bowfin f gold *4
114 icht r green
115 minnow p red h1.22 dorsal=[.60,.11,.09]
116 minnow p silver
117 minnow pr violet h.88 dorsal=[.64,.09,.09]
118 salmon p bronze h.90 dorsal=[.60,.12,.10]
119 herring p silver h1.50
120 minnow r gold dorsal=[.66,.09,.08] anal=[.58,.08,.24]
121 bowfin m bronze h1.04
122 bowfin m green dorsal=[.44,.09,.32]
123 twofin m red h.90
124 minnow m silver h.82 dorsal=[.46,.11,.09]
125 minnow p coral h.90
126 carp r bronze
127 disc 3 teal
128 disc 5 gold h.96
129 salmon 3 silver h1.10 tail=[.21,.23,.62]
130 herring 0 silver h1.15
131 disc 3 red
132 salmon 3 gold h.96
133 minnow 3 silver eye=.034
134 disc 3 violet h.90 prof=[[0,.012,.012,-.05],[.09,.060,.032,-.024],[.22,.220,.060,.002],[.42,.300,.070,.006],[.62,.226,.054,.004],[.80,.066,.024,0],[.93,.030,.012,0]]
135 salmon 3 sand h.82
136 salmon 3 silver h.84 tail=[.20,.22,.66]
137 sail 3 green h.84 dorsal=[.36,.18,.24]
138 twofin 5 teal h1.12 dorsal=[.26,.26,.10]
139 salmon 6 steel h1.32 tail=[.19,.25,.62]
140 carpet 5 bronze h.92 *4
141 pike 6 black h1.24 pect=.18 *3
142 squirrel 6 red h1.10
143 squirrel 6 silver h.80 tail=[.21,.21,.72]
144 pike 6 gray h1.05 pect=.24 *3
145 pike 6 steel h.90
146 pike 6 violet tail=[.18,.20,.72] *3
147 longfin 6 silver h.78 tail=[.19,.20,.5]
148 salmon 6 silver h.82
149 salmon 6 black h.90 eye=.030
150 minnow 6 sand h.58 tail=[.14,.09,.15,1]
151 icht 6 steel h.78 pect=.22
152 herring 6 gold h1.35
153 eel 6 gray h1.15 *3
154 needle 6 bronze h.62 *3
155 needle 6 green h1.10 dorsal=[.34,.09,.48] *4
156 angel 6 bronze *4
157 needle 6 silver h.72 prof=[[0,.002,.002,0],[.22,.008,.008,0],[.33,.026,.020,0],[.44,.034,.024,0],[.64,.032,.022,0],[.85,.018,.011,0],[.94,.014,.007,0]] eyeAt=.32
158 squirrel 6 red h1.02 *3
159 needle 2 black h1.05 bare=1
160 tuna 2 green h.80 anal=[.66,.12,.22]
161 herring 2 silver h.84
162 disc 3 yellow
163 sail 3 gold h.86
164 icht 3 steel h.92
165 twofin 3 coral
166 sail 5 red h1.26 dorsal=[.30,.34,.34]
167 needle 6 silver h.56 *3
168 herring 4 silver h1.40
169 lung w olive
170 bichir w gold h1.15 *5
171 carp w black h1.02 *5
172 gar w green
173 tarpon w silver h.86
174 knife w violet *4
175 salmon w gray h1.24 *4
176 flying w teal h1.15 pect=.34 pelvic=.09 *3
177 sawray w sand *5
178 bichir w coral h1.25 *4
179 lung w bronze h1.05 *4
180 tuna S green h.92 *4
181 sturgeon f gold h1.25 dorsal=[.50,.16,.13] bare=0 eye=.021 prof=[[0,.014,.014,0],[.06,.040,.036,0],[.2,.072,.054,0],[.42,.076,.050,0],[.68,.049,.030,.002],[.86,.027,.015,.008],[.95,.016,.006,.026]]
182 minnow f green
183 herring r silver h1.05
184 herring r gold h1.55
185 coela f teal *4
186 minnow f coral h1.18
187 minnow r sand h1.10
188 minnow f silver h.90 bare=1 tail=[.19,.17,.7]
189 salmon r silver h.94 dorsal=[.46,.17,.09] tail=[.22,.21,.62]
190 herring 1 silver h.94
191 salmon 1 steel h.98 eye=.026 *4
192 salmon 1 gold h1.22 dorsal=[.42,.18,.14] *3
193 bowfin f red h.98 dorsal=[.28,.08,.58] *4
194 gar 1r green h.94
195 ray 1 sand w.92
196 ray 1 bronze w.86 *3
197 salmon 1 silver h.86
198 ray 5 sand w1.10
199 ray 5 coral w1.04
200 ray 5 gray w.84 *4
"""
OWN = {1: (4, 10), 8: (.28, .48), 11: (.9, 1.8), 12: (.2, .4), 34: (1.2, 1.8), 46: (.25, .45), 56: (2, 4), 64: (.3, .6), 71: (.25, .45), 74: (.2, .4), 90: (.4, .8), 95: (3, 6), 100: (.6, 1.1), 103: (.3, .6), 105: (.25, .5), 106: (.3, .6), 107: (.3, .6), 113: (.4, .8), 139: (.5, 1.0), 141: (.25, .45), 144: (.2, .4), 146: (.25, .45), 152: (.2, .35), 155: (.5, 1.0), 157: (.10, .20), 159: (.30, .55), 164: (.4, .8), 179: (.6, 1.1), 180: (.6, 1.2), 185: (.25, .55), 191: (.6, 1.2), 192: (.3, .6), 194: (.4, .8), 195: (.3, .5), 196: (.4, .7)}


def length(no, text):
    """Shortest and longest catch in metres."""
    if no in OWN: return OWN[no]
    t = re.sub(r'[(（](?!一般|約).*?[)）]', '', text); g = re.search(r'一般に(.+?)[)）]', t); t = g.group(1) if g else t
    q = [(float(a), b) for a, b in re.findall(r'([\d.]+)\s*(cm|m)?', t) if a != '.']
    if not q: sys.exit(f'{no}: no length in {text!r}; give one in OWN')
    unit = [b for _, b in q if b][-1]; v = [a * (.01 if (b or unit) == 'cm' else 1) for a, b in q]
    if len(v) > 1: return v[0], v[1]
    return (v[0] * (.45 if '最大' in text or '未満' in text or '以下' in text else .7), v[0] * (1.15 if '超' in text or '以上' in text or '余' in text else 1))


def main():
    rows = [r for r in csv.reader(SRC.open(encoding='utf-8-sig')) if r and r[0].isdigit()]; how = {}
    for line in TABLE.split('\n'):
        if line.strip(): f = line.split(); how[int(f[0])] = f[1:]
    if {int(r[0]) for r in rows} != set(how): sys.exit('the table and the CSV do not hold the same numbers: ' + str({int(r[0]) for r in rows} ^ set(how)))
    out, seen = [], set()
    for r in rows:
        no, (plan, at, hue, *touch) = int(r[0]), how[int(r[0])]; key = r[2].split()[0]; assert key not in seen, key; seen.add(key)
        S = json.loads(json.dumps(PLANS[plan])); kh = kw = 1; star = 0
        for t in touch:
            if t[0] == '*': star = int(t[1])
            elif '=' in t: a, b = t.split('=', 1); S[a] = json.loads(re.sub(r'(?<![\d])\.(\d)', r'0.\1', b))
            elif t[0] == 'h': kh = float(t[1:])
            elif t[0] == 'w': kw = float(t[1:])
        S['prof'] = [[s, round(h * kh, 4), round(w * kw * (kh ** .5 if not S.get('flat') else 1), 4), round(c, 4)] for s, h, w, c in S['prof']]
        lo, hi = length(no, r[4]); star = star or (1 if hi < .13 else 2 if hi < .5 else 3 if hi < 1.3 else 4)
        n = zlib.crc32(key.encode()); j = lambda k: 1 + ((n >> (k * 5)) % 32 - 15.5) / 15.5 * .14
        L = look(no, plan, at, hue, S.get('bare'), n)
        for i, k in enumerate(('back', 'side', 'belly', 'stripe')): S[k] = [round(min(1, v * j(i) * (j(4 + c) ** .5 if k != 'belly' else 1)), 4) for c, v in enumerate(L[k])]
        S['irid'] = .05 if S.get('bare') else HUES[hue][4]; S['mir'] = round(L['mir'], 2)
        if L['pat']: S['pat'] = L['pat']; S['ink'] = [round(v, 3) for v in L['ink']]
        f = dict(name=key, no=no, jp=re.sub(r'[(（].*?[)）]', '', r[1]), sci=r[2], note=r[3], long=r[4], age=r[5], group=r[6], at=at, star=star, size=[round(lo / .85, 3), round(max(hi / 1.15, lo / .85 * 1.02), 3)])
        if key not in IN_SCENE: f.update({k: v for k, v in S.items() if v != 0}, amp=.045 if plan in ('giant', 'lamnid', 'ray', 'sawray') else .11 if plan in ('eel', 'hag') else .08)
        out.append(f)
    js = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':')).replace('0.', '.')
    text = '// Made by fish/species.py from the list of 200 fishes; do not edit by hand.\nexport const SITES = ' + js(list(SITES.values())) + ';\nexport const LIST = [\n' + ',\n'.join('{' + ','.join(f'{k}:{js(v)}' for k, v in f.items()) + '}' for f in out) + '\n];\n'
    text = re.sub(r'(?<=\d)\.(?=\d)', '.', text); (ROOT / 'src/species.js').write_text(text, encoding='utf-8')
    c = {}
    for f in out:
        for a in f['at']: c[a] = c.get(a, 0) + 1
    print(len(out), 'fishes;', 'per place', dict(sorted(c.items())), '; per star', {s: sum(f['star'] == s for f in out) for s in range(1, 6)}, ';', len(text) // 1024, 'KB')


main()
