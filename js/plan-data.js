// Traced floor-plan data for The Konkan Hacienda.
// Source: "Discussed_Furniture layout.pdf" (WELLTHENSO, presentation layout – NTS, scaled from printed dimensions).
// All raw coordinates are pixels in a 3600px-wide render of the PDF page (y down).
// Scale derived from printed dimensions: 16'-8" = 415px  =>  24.93 px / ft.
// APPROXIMATE – to be refined once exact dimensioned drawings are available.

export const PX_PER_FT = 24.93;
export const M_PER_PX = 0.3048 / PX_PER_FT;
export const ORIGIN = [1700, 1300]; // plan px that maps to world (0,0)

// helpers to enter points in the coordinates of the crops I traced from
const gA = (x, y) => [x + 180, y + 484];
const gB = (x, y) => [x + 1620, y + 484];
const fA = (x, y) => [x + 792, y + 484];
const fB = (x, y) => [x + 1872, y + 484];
const P = (...pts) => pts;

export function toWorld([x, y]) {
  return [(x - ORIGIN[0]) * M_PER_PX, (y - ORIGIN[1]) * M_PER_PX];
}

// ---------------------------------------------------------------------------
// GROUND FLOOR
// wall kinds: solid | glass (framed floor-to-ceiling glazing) | rail
// openings: {a,b} endpoints of the gap on the wall, type door|slider|window|arch
// ---------------------------------------------------------------------------
export const GF = {
  walls: [
    // --- Main family hall (hexagonal living wing) : glazed on three sides
    { id: 'lw_nw', kind: 'glass', pts: P(gA(660, 640), gA(1163, 425)),
      open: [{ a: gA(890, 540), b: gA(1040, 478), type: 'slider' }] },
    { id: 'lw_e', kind: 'glass', pts: P(gA(1163, 425), gA(1272, 680), gA(1328, 805), gA(1385, 935)),
      open: [{ a: gA(1190, 482), b: gA(1255, 628), type: 'slider' }, { a: gA(1342, 840), b: gA(1378, 920), type: 'slider' }] },
    { id: 'lw_w', kind: 'glass', pts: P(gA(660, 640), gA(770, 897)),
      open: [{ a: gA(735, 815), b: gA(766, 888), type: 'slider' }] },
    { id: 'niche', kind: 'solid', pts: P(gA(770, 897), gA(850, 1098)) },
    { id: 'passage_nw', kind: 'solid', pts: P(gA(548, 1042), gA(770, 897)) },
    // --- Tall-unit / kitchen block (west)
    { id: 'k_west', kind: 'solid', pts: P(gA(548, 1042), gA(548, 1455)),
      open: [{ a: gA(548, 1128), b: gA(548, 1215), type: 'door' }, { a: gA(548, 1246), b: gA(548, 1322), type: 'door' }] },
    { id: 'k_top', kind: 'solid', pts: P(gA(548, 1232), gA(930, 1232)),
      open: [{ a: gA(612, 1232), b: gA(690, 1232), type: 'door' }] },
    { id: 'k_east', kind: 'solid', pts: P(gA(930, 1232), gA(930, 1455)) },
    { id: 'k_bot', kind: 'solid', pts: P(gA(548, 1455), gA(930, 1455)),
      open: [{ a: gA(585, 1455), b: gA(695, 1455), type: 'window' }, { a: gA(760, 1455), b: gA(895, 1455), type: 'window' }] },
    // --- Dining / aquarium / bar wall (long diagonal)
    { id: 'dine_diag', kind: 'solid', pts: P(gA(930, 1455), gA(1500, 1205)),
      open: [{ a: gA(1400, 1249), b: gA(1494, 1208), type: 'window' }] },
    { id: 'dine_east', kind: 'solid', pts: P(gA(1430, 1045), gA(1500, 1205)) },
    // glass partition living <-> internal passage
    { id: 'part_lp', kind: 'glass', pts: P(gA(1385, 935), gA(1430, 1045)),
      open: [{ a: gA(1396, 962), b: gA(1418, 1016), type: 'slider' }] },
    // glazing along the pool (north side of internal passage)
    { id: 'pool_glass', kind: 'glass', pts: P(gA(1385, 938), gB(540, 695)),
      open: [{ a: gB(300, 790), b: gB(370, 762), type: 'slider' }] },
    // --- Informal seating / TV room
    { id: 'tv_nw', kind: 'glass', pts: P(gB(430, 455), gB(700, 245)),
      open: [{ a: gB(500, 400), b: gB(600, 322), type: 'slider' }] },
    { id: 'tv_ncorner', kind: 'solid', pts: P(gB(700, 245), gB(748, 207)) },
    { id: 'tv_ne', kind: 'glass', pts: P(gB(748, 207), gB(1005, 545)),
      open: [{ a: gB(950, 482), b: gB(990, 534), type: 'slider' }] },
    { id: 'tv_w', kind: 'solid', pts: P(gB(380, 495), gB(430, 455)) },
    { id: 'tv_sw', kind: 'glass', pts: P(gB(380, 495), gB(550, 700)) },
    { id: 'tv_se', kind: 'glass', pts: P(gB(1000, 555), gB(805, 710)),
      open: [{ a: gB(880, 640), b: gB(930, 603), type: 'slider' }] },
    { id: 'tv_door_wall', kind: 'solid', pts: P(gB(550, 700), gB(640, 820)),
      open: [{ a: gB(578, 735), b: gB(622, 792), type: 'door' }] },
    // --- Entrance foyer (curved)
    { id: 'foyer_n', kind: 'solid', pts: P(gB(1005, 545), gB(1040, 590), gB(1075, 603), gB(1130, 590), gB(1195, 558), gB(1225, 548)) },
    { id: 'foyer_porch_n', kind: 'solid', pts: P(gB(1225, 548), gB(1245, 612)),
      open: [] },
    { id: 'foyer_door_w', kind: 'solid', pts: P(gB(1245, 548), gB(1300, 798)),
      open: [{ a: gB(1255, 600), b: gB(1288, 730), type: 'door' }] },
    { id: 'foyer_s', kind: 'solid', pts: P(gB(1300, 798), gB(1240, 828), gB(1150, 858), gB(1060, 870), gB(990, 858), gB(930, 830), gB(870, 780), gB(812, 712)) },
    // --- Powder bathroom
    { id: 'powder_in', kind: 'solid', pts: P(gB(812, 712), gB(790, 722), gB(775, 760), gB(780, 880), gB(770, 868)),
      open: [{ a: gB(735, 775), b: gB(785, 765), type: 'door' }] },
    { id: 'powder_s', kind: 'solid', pts: P(gB(945, 848), gB(915, 970), gB(780, 880)),
      open: [{ a: gB(922, 890), b: gB(940, 940), type: 'window' }] },
    // --- Guest bathroom / shower area / stair wall
    { id: 'guest_n', kind: 'solid', pts: P(gB(435, 955), gB(520, 922), gB(655, 823), gB(720, 865), gB(770, 968)),
      open: [{ a: gB(448, 960), b: gB(480, 1010), type: 'door' }] },
    { id: 'guest_s', kind: 'solid', pts: P(gB(770, 970), gB(660, 1050), gB(545, 1112), gB(512, 1130), gB(470, 1020), gB(437, 955)),
      open: [{ a: gB(548, 1108), b: gB(655, 1052), type: 'window' }, { a: gB(695, 998), b: gB(740, 985), type: 'window' }] },
    { id: 'artwork_wall', kind: 'solid', pts: P(gB(512, 1130), gB(380, 1078), gB(215, 1138), gB(190, 1130), gB(160, 1090)) },
    { id: 'stair_back', kind: 'solid', pts: P(gB(160, 1090), gA(1500, 1205)) },
    // --- Hot (service) kitchen – open with fixed mosquito nets
    { id: 'hk_net_n', kind: 'rail', pts: P(gA(40, 1040), gA(548, 1042)) },
    { id: 'hk_net_s', kind: 'rail', pts: P(gA(55, 1468), gA(548, 1468)) },
    { id: 'hk_net_w', kind: 'rail', pts: P(gA(55, 1040), gA(55, 1468)) },
  ],
  columns: [
    gA(660, 640), gA(1163, 425), gA(1272, 680), gA(1328, 805), gA(1385, 935), gA(770, 897), gA(825, 1022), gA(1430, 1045),
    gA(1500, 1205), gA(1160, 1350), gA(727, 1455), gA(548, 1455), gA(930, 1455), gA(548, 1042), gA(930, 1232),
    gB(755, 215), gB(1005, 545), gB(905, 420), gB(420, 540), gB(550, 700), gB(790, 260), gB(1205, 550), gB(1325, 505),
    gB(1415, 750), gB(1300, 798), gB(505, 928), gB(912, 970), gB(165, 1085), gB(100, 860),
  ],
  rooms: [
    // id, name, polygon (plan px), floor key, group
    { id: 'hall', name: 'Main family hall, dining & bar', poly: P(gA(660, 640), gA(1163, 425), gA(1272, 680), gA(1328, 805), gA(1385, 935), gA(1430, 1045), gA(1500, 1205), gA(930, 1455), gA(930, 1232), gA(548, 1232), gA(548, 1042), gA(770, 897)), group: 'hall' },
    { id: 'kitchen', name: 'Cold kitchen', poly: P(gA(548, 1232), gA(930, 1232), gA(930, 1455), gA(548, 1455)), group: 'kitchen' },
    { id: 'hotk', name: 'Hot kitchen (service)', poly: P(gA(55, 1175), gA(548, 1175), gA(548, 1468), gA(55, 1468)), group: 'hotk' },
    { id: 'extpass', name: 'External passage', poly: P(gA(40, 1042), gA(548, 1042), gA(548, 1175), gA(40, 1175)), group: 'extpass' },
    { id: 'passage', name: 'Internal passage & stair hall', poly: P(gA(1385, 935), gB(540, 695), gB(655, 823), gB(520, 922), gB(380, 1078), gB(215, 1138), gB(160, 1090), gA(1500, 1205), gA(1430, 1045)), group: 'passage' },
    { id: 'tvroom', name: 'Guest sitting / TV room', poly: P(gB(430, 455), gB(748, 207), gB(1005, 545), gB(805, 710), gB(640, 820), gB(550, 700), gB(380, 495)), group: 'tv' },
    { id: 'foyer', name: 'Entrance & foyer', poly: P(gB(1005, 545), gB(1040, 590), gB(1075, 603), gB(1130, 590), gB(1195, 558), gB(1225, 548), gB(1245, 612), gB(1300, 798), gB(1240, 828), gB(1150, 858), gB(1060, 870), gB(990, 858), gB(930, 830), gB(870, 780), gB(812, 712), gB(805, 710)), group: 'foyer' },
    { id: 'powder', name: 'Powder bathroom', poly: P(gB(812, 712), gB(870, 780), gB(945, 848), gB(915, 970), gB(780, 880), gB(775, 760)), group: 'powder' },
    { id: 'guestbath', name: 'Guest bathroom', poly: P(gB(435, 955), gB(520, 922), gB(655, 823), gB(720, 865), gB(770, 968), gB(660, 1050), gB(545, 1112), gB(512, 1130), gB(470, 1020)), group: 'guestbath' },
  ],
  decks: [
    // outdoor decks / terraces (red outlines)
    { id: 'deck_hall', name: 'Hall deck', poly: P(gA(567, 452), gA(1092, 227), gA(1170, 410), gA(1163, 425), gA(660, 640)) },
    { id: 'deck_tv', name: 'TV-room deck', poly: P(gB(278, 372), gB(650, 78), gB(745, 195), gB(430, 455)) },
    { id: 'porch', name: 'Entrance porch', poly: P(gB(1225, 548), gB(1395, 475), gB(1495, 735), gB(1300, 798)) },
  ],
  pool: P(gA(1195, 40), gB(45, 45), gB(365, 745), gA(1550, 830)),
};

// ---------------------------------------------------------------------------
// FIRST FLOOR (chosen layouts: Arya's room = Option 1, master bed orientation = Option 2)
// ---------------------------------------------------------------------------
export const FF = {
  walls: [
    // --- Master wing
    { id: 'm_terrace_door', kind: 'glass', pts: P(fA(255, 815), fA(768, 598)),
      open: [{ a: fA(430, 740), b: fA(620, 658), type: 'slider' }] },
    { id: 'm_n', kind: 'solid', pts: P(fA(768, 598), fA(925, 578)),
      open: [{ a: fA(810, 610), b: fA(900, 585), type: 'window' }] },
    { id: 'm_e', kind: 'solid', pts: P(fA(925, 578), fA(1050, 850)),
      open: [{ a: fA(945, 600), b: fA(985, 685), type: 'window' }, { a: fA(990, 700), b: fA(1040, 810), type: 'window' }] },
    { id: 'm_door_wall', kind: 'solid', pts: P(fA(1050, 850), fA(1110, 960)),
      open: [{ a: fA(1060, 870), b: fA(1092, 942), type: 'door' }] },
    { id: 'm_storage', kind: 'solid', pts: P(fA(1110, 960), fA(1135, 1030), fA(1005, 1160)) },
    { id: 'm_south', kind: 'solid', pts: P(fA(1005, 1160), fA(660, 1300), fA(480, 1380)) },
    { id: 'm_dress_e', kind: 'solid', pts: P(fA(690, 1000), fA(790, 1250)),
      open: [{ a: fA(700, 1090), b: fA(755, 1190), type: 'door' }] },
    { id: 'm_west', kind: 'solid', pts: P(fA(255, 815), fA(275, 855), fA(345, 1025), fA(385, 1105), fA(480, 1380)),
      open: [{ a: fA(398, 1215), b: fA(458, 1308), type: 'door' }] },
    { id: 'm_war', kind: 'solid', pts: P(fA(385, 1105), fA(690, 1000)) },
    // --- Master bathroom
    { id: 'mb_n', kind: 'solid', pts: P(fA(55, 1000), fA(165, 925), fA(270, 858)),
      open: [{ a: fA(70, 995), b: fA(110, 965), type: 'window' }] },
    { id: 'mb_w', kind: 'solid', pts: P(fA(55, 1000), fA(55, 1415)),
      open: [{ a: fA(55, 1020), b: fA(55, 1200), type: 'window' }] },
    { id: 'mb_s', kind: 'solid', pts: P(fA(55, 1415), fA(435, 1415), fA(480, 1380)) },
    // --- Terrace / railings
    { id: 't_rail_n', kind: 'rail', pts: P(fA(150, 590), fA(680, 362)) },
    { id: 't_rail_e', kind: 'rail', pts: P(fA(680, 362), fA(768, 598)) },
    { id: 't_rail_w', kind: 'rail', pts: P(fA(150, 590), fA(255, 815)) },
    // --- Arya's room (Option 1)
    { id: 'a_nw', kind: 'glass', pts: P(fB(245, 455), fB(612, 170)),
      open: [{ a: fB(300, 415), b: fB(420, 322), type: 'slider' }] },
    { id: 'a_n', kind: 'solid', pts: P(fB(612, 170), fB(645, 215)) },
    { id: 'a_ne', kind: 'glass', pts: P(fB(645, 215), fB(870, 495)),
      open: [{ a: fB(808, 425), b: fB(860, 485), type: 'slider' }] },
    { id: 'a_se', kind: 'solid', pts: P(fB(870, 495), fB(695, 720), fB(445, 715)),
      open: [{ a: fB(545, 716), b: fB(630, 717), type: 'door' }] },
    { id: 'a_sw', kind: 'glass', pts: P(fB(245, 455), fB(285, 497), fB(445, 715)),
      open: [{ a: fB(310, 530), b: fB(380, 630), type: 'window' }] },
    // balcony railings
    { id: 'ab_rail', kind: 'rail', pts: P(fB(140, 318), fB(425, 90), fB(560, 62), fB(612, 170)) },
    { id: 'ab_rail2', kind: 'rail', pts: P(fB(140, 318), fB(245, 455)) },
    // --- Walk-in wardrobe / bathroom wing
    { id: 'w_n', kind: 'solid', pts: P(fB(870, 495), fB(920, 545), fB(960, 560), fB(1050, 520), fB(1190, 462)),
      open: [{ a: fB(985, 545), b: fB(1040, 520), type: 'window' }] },
    { id: 'w_e', kind: 'solid', pts: P(fB(1085, 520), fB(1120, 600), fB(1150, 740)),
      open: [{ a: fB(1100, 530), b: fB(1115, 600), type: 'door' }] },
    { id: 'w_s', kind: 'solid', pts: P(fB(1150, 740), fB(1010, 800), fB(900, 818), fB(830, 805), fB(790, 780)) },
    { id: 'w_w', kind: 'solid', pts: P(fB(830, 560), fB(780, 640), fB(830, 740), fB(840, 780)),
      open: [{ a: fB(835, 590), b: fB(810, 640), type: 'door' }] },
    { id: 'b2_rail', kind: 'rail', pts: P(fB(1190, 462), fB(1325, 560), fB(1330, 690), fB(1280, 720)) },
    // --- Utility (curved)
    { id: 'u_curve', kind: 'solid', pts: P(fB(640, 800), fB(720, 850), fB(780, 890), fB(785, 915)) },
    { id: 'u_curve2', kind: 'solid', pts: P(fB(715, 665), fB(740, 690), fB(800, 780), fB(830, 805)) },
    // --- Internal passage + stair rails
    { id: 'p_rail_n', kind: 'rail', pts: P(fA(1060, 835), fB(440, 575)) },
    { id: 'p_rail_s', kind: 'rail', pts: P(fA(1130, 1030), fB(110, 1090), fB(370, 1000), fB(410, 985)) },
  ],
  columns: [
    fA(165, 597), fA(668, 380), fA(780, 635), fA(925, 575), fA(1050, 852), fA(1005, 1158), fA(660, 1300), fA(272, 855), fA(345, 1027), fA(55, 1405), fA(230, 1405),
    fB(645, 212), fB(770, 375), fB(870, 498), fB(285, 497), fB(412, 660), fB(1190, 462), fB(1325, 560), fB(1280, 718), fB(370, 880), fB(235, 1030),
  ],
  rooms: [
    { id: 'master', name: 'Master bedroom, sitting & study', poly: P(fA(255, 815), fA(768, 598), fA(925, 578), fA(1050, 850), fA(1110, 960), fA(1135, 1030), fA(1005, 1160), fA(790, 1250), fA(690, 1000), fA(385, 1105), fA(345, 1025), fA(275, 855)), group: 'master' },
    { id: 'dress', name: 'Master dressing', poly: P(fA(385, 1105), fA(690, 1000), fA(790, 1250), fA(480, 1380)), group: 'master' },
    { id: 'mbath', name: 'Master bathroom', poly: P(fA(55, 1000), fA(165, 925), fA(270, 858), fA(345, 1025), fA(385, 1105), fA(480, 1380), fA(435, 1415), fA(55, 1415)), group: 'mbath' },
    { id: 'arya', name: "Arya's bedroom", poly: P(fB(245, 455), fB(612, 170), fB(645, 215), fB(870, 495), fB(695, 720), fB(445, 715), fB(285, 497)), group: 'arya' },
    { id: 'wardrobe', name: "Arya's walk-in wardrobe", poly: P(fB(830, 560), fB(920, 545), fB(960, 560), fB(1085, 520), fB(1130, 610), fB(850, 740), fB(780, 640)), group: 'arya_wd' },
    { id: 'abath', name: "Arya's bathroom", poly: P(fB(850, 740), fB(1130, 610), fB(1150, 740), fB(1010, 800), fB(900, 818), fB(830, 805)), group: 'abath' },
    { id: 'fpass', name: 'Landing & internal passage', poly: P(fA(1060, 835), fB(440, 575), fB(560, 640), fB(715, 665), fB(740, 690), fB(585, 735), fB(592, 792), fB(500, 858), fB(380, 880), fB(370, 1000), fB(110, 1090), fA(1130, 1030), fA(1110, 960), fA(1050, 850)), group: 'fpass' },
    { id: 'utility', name: 'Utility', poly: P(fB(585, 735), fB(715, 665), fB(740, 690), fB(800, 780), fB(785, 915), fB(720, 850), fB(640, 800)), group: 'utility' },
  ],
  decks: [
    { id: 'terrace', name: 'Master terrace', poly: P(fA(150, 590), fA(680, 362), fA(768, 598), fA(255, 815)) },
    { id: 'abalcony', name: "Arya's balcony", poly: P(fB(140, 318), fB(425, 90), fB(560, 62), fB(612, 170), fB(245, 455)) },
    { id: 'abalcony2', name: "Arya's east balcony", poly: P(fB(1190, 462), fB(1325, 560), fB(1330, 690), fB(1280, 720), fB(1150, 740), fB(1085, 520)) },
  ],
};
