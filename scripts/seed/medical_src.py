"""Tags, cuisines, medical conditions and the seeded profile.

Medical content is general dietary guidance, not a diagnosis or treatment plan.
Where a rule carries a gram figure that the cited source does not give, the rule is
marked "orientativo": a configurable starting point to review with a doctor.
"""

NIDDK = {
    "title": "NIDDK – Eating, Diet, & Nutrition for Hemorrhoids",
    "url": "https://www.niddk.nih.gov/health-information/digestive-diseases/hemorrhoids/eating-diet-nutrition",
}
NHS = {
    "title": "NHS – Piles (haemorrhoids)",
    "url": "https://www.nhs.uk/conditions/piles-haemorrhoids/",
}
ALTOMARE = {
    "title": "Altomare et al., Dis Colon Rectum 2006 (ensayo clínico: ají y síntomas hemorroidales)",
    "url": "https://pubmed.ncbi.nlm.nih.gov/16708161/",
}

CATALOG_SOURCES = [
    {"code": "usda", "title": "USDA FoodData Central – SR Legacy (abril 2018)", "url": "https://fdc.nal.usda.gov/download-datasets"},
    {"code": "peru", "title": "Tablas Peruanas de Composición de Alimentos, 10.ª ed. (INS/CENAN, 2017)",
     "url": "https://lamejorreceta.ins.gob.pe/sites/default/files/2020-12/tablas-peruanas-QR_0.pdf"},
    {"code": "recetas", "title": "Cantidades de receta: recetas caseras de referencia (no certificadas); los macros se calculan sumando ingredientes", "url": ""},
]

CUISINES = [
    {"code": "internacional", "name_es": "Comida internacional", "name_en": "International food",
     "description_es": "Platos reconocibles en todo el mundo.", "description_en": "Dishes recognised worldwide.", "sort": 1},
    {"code": "bolivia", "name_es": "Comida boliviana", "name_en": "Bolivian food",
     "description_es": "Platos, panes, bebidas y dulces tradicionales de Bolivia.", "description_en": "Traditional Bolivian dishes, breads, drinks and sweets.", "sort": 2},
]

# Keywords match photo-estimated item names (accents and case ignored, whole words).
TAGS = [
    {"code": "picante", "name_es": "Picante", "name_en": "Spicy",
     "keywords": "aji,ajies,locoto,rocoto,picante,picantes,chile,chili,jalapeno,llajua,sriracha,buffalo,spicy,hot sauce,salsa picante,uchu"},
    {"code": "alcohol", "name_es": "Alcohol", "name_en": "Alcohol",
     "keywords": "cerveza,vino,singani,chicha,chuflay,yunguenito,sangria,whisky,ron,vodka,pisco,beer,wine,cocktail,coctel,te con te,licor"},
    {"code": "cafeina", "name_es": "Cafeína", "name_en": "Caffeine",
     "keywords": "cafe,coffee,capuchino,cappuccino,espresso,latte,te,tea,cola,coca cola,energizante,energy drink"},
    {"code": "embutido", "name_es": "Embutido / carne procesada", "name_en": "Processed meat",
     "keywords": "chorizo,salchicha,salchichas,hot dog,jamon,tocino,bacon,pepperoni,mortadela,salame,salami,sausage,ham,frankfurter,choripan"},
    {"code": "queso", "name_es": "Queso", "name_en": "Cheese",
     "keywords": "queso,quesillo,cheese,mozzarella,parmesano,parmesan,cheddar,quesadilla"},
    {"code": "carne", "name_es": "Carne", "name_en": "Meat",
     "keywords": "carne,res,cerdo,pollo,cordero,llama,charque,lomo,bistec,bife,chicharron,costilla,costillas,milanesa,silpancho,anticucho,beef,pork,chicken,lamb,steak,meat,ribs,brisket,muslo,pechuga"},
    {"code": "helado", "name_es": "Helado", "name_en": "Ice cream", "keywords": "helado,helados,ice cream,gelato"},
    {"code": "snack_frito", "name_es": "Snack frito de bolsa", "name_en": "Packaged fried snack", "keywords": "chips,papas de bolsa,nachos,totopos,doritos"},
    {"code": "frito", "name_es": "Frito", "name_en": "Fried",
     "keywords": "frito,frita,fritos,fritas,fried,apanado,apanada,broaster,tempura,nuggets,papas fritas,french fries,fries,rebozado"},
    {"code": "comida_rapida", "name_es": "Comida rápida", "name_en": "Fast food",
     "keywords": "hamburguesa,burger,pizza,hot dog,nuggets,fast food,comida rapida"},
    {"code": "horneado", "name_es": "Horneado", "name_en": "Baked", "keywords": ""},
    {"code": "azucar", "name_es": "Azúcar añadida", "name_en": "Added sugar", "keywords": ""},
    {"code": "lacteo_graso", "name_es": "Lácteo graso", "name_en": "Full-fat dairy", "keywords": ""},
    {"code": "pescado", "name_es": "Pescado / mariscos", "name_en": "Fish / seafood", "keywords": ""},
]

CONDITIONS = [
    {
        "code": "hemorroides",
        "name_es": "Hemorroides",
        "name_en": "Hemorrhoids",
        "description_es": (
            "Las guías recomiendan sobre todo comer más fibra (de forma gradual) y beber suficiente líquido para que "
            "las deposiciones sean blandas, y no abusar de alimentos con poca o ninguna fibra. Esta información es "
            "orientativa y no reemplaza la indicación de un médico."
        ),
        "description_en": (
            "Guidelines mainly recommend eating more fibre (increased gradually) and drinking enough fluid so stools "
            "stay soft, and not overdoing foods with little or no fibre. This is general guidance, not a substitute "
            "for medical advice."
        ),
    }
]

# level: avoid (red) | limit (amber) | favor (green)
# kind: tag | fiber_min_daily | fiber_low_serving | fiber_high_serving
# estimate=True means the gram figure is NOT from the cited source.
HEMORROIDES_LIMITS = [
    {"kind": "fiber_min_daily", "level": "favor", "min_g_day": 28, "estimate": False,
     "message_es": "Fibra mínima diaria: 28 g (14 g por cada 1.000 kcal en una dieta de 2.000 kcal). Auméntala de a poco y acompáñala con líquidos.",
     "message_en": "Daily fibre minimum: 28 g (14 g per 1,000 kcal on a 2,000 kcal diet). Increase it gradually and drink fluids with it.",
     **NIDDK},
    {"kind": "fiber_low_serving", "level": "limit", "threshold": 2, "estimate": True,
     "message_es": "Plato bajo en fibra (menos de 2 g por porción). Las guías piden no abusar de alimentos con poca fibra; acompáñalo con verduras, frutas o legumbres.",
     "message_en": "Low-fibre dish (under 2 g per serving). Guidelines advise not overdoing low-fibre foods; pair it with vegetables, fruit or legumes.",
     **NIDDK},
    {"kind": "fiber_high_serving", "level": "favor", "threshold": 5, "estimate": True,
     "message_es": "Buena fuente de fibra (5 g o más por porción).",
     "message_en": "Good source of fibre (5 g or more per serving).",
     **NIDDK},
    {"kind": "tag", "tag": "embutido", "level": "limit", "max_g_serving": 50, "estimate": True,
     "message_es": "Embutidos y carnes procesadas: alimentos procesados con poca fibra. Límite orientativo: 50 g por porción.",
     "message_en": "Processed meats: processed foods with little fibre. Suggested limit: 50 g per serving.",
     **NIDDK},
    {"kind": "tag", "tag": "queso", "level": "limit", "max_g_serving": 40, "estimate": True,
     "message_es": "Queso: el NIDDK lo menciona entre los alimentos con poca fibra que conviene no abusar. Límite orientativo: 40 g por porción.",
     "message_en": "Cheese: NIDDK lists it among low-fibre foods not to overdo. Suggested limit: 40 g per serving.",
     **NIDDK},
    {"kind": "tag", "tag": "carne", "level": "limit", "max_g_serving": 150, "estimate": True,
     "message_es": "Carne: no aporta fibra y el NIDDK la incluye entre los alimentos a no abusar. Límite orientativo: 150 g por porción.",
     "message_en": "Meat: has no fibre and NIDDK lists it among foods not to overdo. Suggested limit: 150 g per serving.",
     **NIDDK},
    {"kind": "tag", "tag": "frito", "level": "limit", "estimate": False,
     "message_es": "Frituras: suelen ser bajas en fibra (el NIDDK menciona papas fritas de bolsa y comida rápida).",
     "message_en": "Fried foods: usually low in fibre (NIDDK mentions chips and fast food).",
     **NIDDK},
    {"kind": "tag", "tag": "comida_rapida", "level": "limit", "estimate": False,
     "message_es": "Comida rápida: el NIDDK la menciona entre los alimentos con poca fibra a limitar.",
     "message_en": "Fast food: NIDDK lists it among low-fibre foods to limit.",
     **NIDDK},
    {"kind": "tag", "tag": "snack_frito", "level": "limit", "estimate": False,
     "message_es": "Papas fritas de bolsa y snacks similares: poca fibra (NIDDK).",
     "message_en": "Chips and similar snacks: little fibre (NIDDK).",
     **NIDDK},
    {"kind": "tag", "tag": "helado", "level": "limit", "estimate": False,
     "message_es": "Helado: el NIDDK lo menciona entre los alimentos con poca fibra a limitar.",
     "message_en": "Ice cream: NIDDK lists it among low-fibre foods to limit.",
     **NIDDK},
    {"kind": "tag", "tag": "alcohol", "level": "limit", "estimate": False,
     "message_es": "Alcohol: el NHS recomienda reducirlo para evitar el estreñimiento.",
     "message_en": "Alcohol: the NHS advises cutting down to avoid constipation.",
     **NHS},
    {"kind": "tag", "tag": "cafeina", "level": "limit", "estimate": False,
     "message_es": "Cafeína (café, té, cola): el NHS recomienda reducirla para evitar el estreñimiento.",
     "message_en": "Caffeine (coffee, tea, cola): the NHS advises cutting down to avoid constipation.",
     **NHS},
    {"kind": "tag", "tag": "picante", "level": "limit", "estimate": False,
     "message_es": "Picante: evidencia mixta. Un ensayo clínico no encontró que el ají empeore los síntomas, pero si te causa ardor o molestia, evítalo durante los brotes.",
     "message_en": "Spicy food: mixed evidence. A clinical trial found chili did not worsen symptoms, but if it causes burning or discomfort, avoid it during flare-ups.",
     **ALTOMARE},
]

PROFILES = [
    {
        "name": "Brad",
        "kcal_target": 2000,
        "protein_target": 120,
        "fiber_target": 28,
        "notes": "",
        "conditions": ["hemorroides"],
        "limits": [dict(l, condition="hemorroides") for l in HEMORROIDES_LIMITS],
    }
]
