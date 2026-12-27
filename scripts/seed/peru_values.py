"""Values transcribed from: Tablas Peruanas de Composición de Alimentos, 10.ª ed.
Instituto Nacional de Salud / CENAN, Lima 2017 (PDF del Repositorio INS, handle 20.500.14196/1034).

Per 100 g of food. carbs_g = carbohidratos TOTALES <CHOCDF> (same basis as USDA "by difference").
None = the table shows "•" (dato no reportado o desconocido): never filled in by guess.
fiber_g for animal foods (llama, charqui) is 0 by definition (dietary fibre is plant material);
the table itself reports "•". This is stated in the source note shown in the app.
Sodium comes from the minerals page that follows each composition page.
"""

P = {
    "chuno":       {"code": "U 20",  "page": 68, "name": "Papa chuño negro",                         "kcal": 333, "protein_g": 4.0,  "fat_g": 0.2, "carbs_g": 79.4, "fiber_g": None, "sodium_mg": None},
    "tunta":       {"code": "U 24",  "page": 68, "name": "Papa moraya chuño pelado",                 "kcal": 323, "protein_g": 1.9,  "fat_g": 0.5, "carbs_g": 77.7, "fiber_g": None, "sodium_mg": None},
    "charque":     {"code": "F 76",  "page": 52, "name": "Llama, carne seca de (charqui)",           "kcal": 279, "protein_g": 57.7, "fat_g": 3.6, "carbs_g": 1.1,  "fiber_g": 0,    "sodium_mg": None, "note": "fibra 0: alimento de origen animal"},
    "carne_llama": {"code": "F 75",  "page": 52, "name": "Llama, carne fresca de",                   "kcal": 130, "protein_g": 22.5, "fat_g": 3.3, "carbs_g": 2.7,  "fiber_g": 0,    "sodium_mg": None, "note": "fibra 0: alimento de origen animal"},
    "aji_amarillo": {"code": "B 4",  "page": 24, "name": "Ají amarillo molido fresco sin sal",       "kcal": 52,  "protein_g": 1.9,  "fat_g": 1.7, "carbs_g": 9.2,  "fiber_g": None, "sodium_mg": None},
    "aji_colorado": {"code": "B 6",  "page": 24, "name": "Ají panca",                                "kcal": 189, "protein_g": 7.0,  "fat_g": 7.8, "carbs_g": 58.5, "fiber_g": 28.7, "sodium_mg": None},
    "oca":         {"code": "U 50",  "page": 70, "name": "Oca sin cáscara",                          "kcal": 53,  "protein_g": 0.7,  "fat_g": 0.0, "carbs_g": 15.6, "fiber_g": 2.4,  "sodium_mg": None},
    "papaliza":    {"code": "U 17",  "page": 68, "name": "Olluco sin cáscara",                       "kcal": 59,  "protein_g": 1.1,  "fat_g": 0.1, "carbs_g": 14.3, "fiber_g": None, "sodium_mg": None},
    "mote":        {"code": "A 39",  "page": 16, "name": "Maíz, mote de (sancochado)",               "kcal": 103, "protein_g": 2.6,  "fat_g": 1.3, "carbs_g": 21.1, "fiber_g": None, "sodium_mg": None},
    "maiz_morado": {"code": "A 104", "page": 18, "name": "Maíz morado, harina de (api)",             "kcal": 318, "protein_g": 8.5,  "fat_g": 4.2, "carbs_g": 74.3, "fiber_g": 9.8,  "sodium_mg": 16},
    "tarwi":       {"code": "T 37",  "page": 64, "name": "Frejol tarhui o chocho cocido con cáscara", "kcal": 140, "protein_g": 11.6, "fat_g": 8.6, "carbs_g": 9.5,  "fiber_g": 2.8,  "sodium_mg": None},
    "canahua":     {"code": "A 80",  "page": 18, "name": "Cañihua, harina de",                       "kcal": 327, "protein_g": 15.2, "fat_g": 8.3, "carbs_g": 63.0, "fiber_g": 14.9, "sodium_mg": 11},
    "chicha_maiz": {"code": "H 4",   "page": 56, "name": "Chicha de jora",                           "kcal": 28,  "protein_g": 0.4,  "fat_g": 0.3, "carbs_g": 5.8,  "fiber_g": None, "sodium_mg": None},
}
