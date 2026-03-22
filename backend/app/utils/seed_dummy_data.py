"""
Seed script - clears all collections and inserts:
  6 users (Andhra Pradesh focused)
  60 properties — 40 across AP cities + 20 from other metros
  Real JPG images prop_01.jpg to prop_25.jpg from uploads/properties/

Run:
    cd backend
    python -m app.utils.seed_dummy_data
"""
import asyncio
from datetime import UTC, datetime, timedelta

from motor.motor_asyncio import AsyncIOMotorClient

from app.config import settings
from app.utils.security import hash_password

USERS = [
    {"name": "Ravi Reddy",     "email": "ravi.reddy@nestora.in",     "phone": "9100000001", "password": "Ravi@1234"},
    {"name": "Sneha Lakshmi",  "email": "sneha.lakshmi@nestora.in",  "phone": "9100000002", "password": "Sneha@1234"},
    {"name": "Kiran Varma",    "email": "kiran.varma@nestora.in",    "phone": "9100000003", "password": "Kiran@1234"},
    {"name": "Priya Nair",     "email": "priya.nair@nestora.in",     "phone": "9100000004", "password": "Priya@1234"},
    {"name": "Arjun Mehta",    "email": "arjun.mehta@nestora.in",    "phone": "9100000005", "password": "Arjun@1234"},
    {"name": "Divya Rao",      "email": "divya.rao@nestora.in",      "phone": "9100000006", "password": "Divya@1234"},
]

# (city, area, bhk, bathrooms, sqft, price, tags, title_suffix, description)
PROPERTIES_PER_USER = [
    # Ravi Reddy — Visakhapatnam & Vijayawada
    [
        ("Visakhapatnam", "MVP Colony",        3, 2, 1380, 7800000,  ["sea-view", "gated-community", "gym"],           "Sea Breeze Towers",      "Stunning sea-view apartment in the heart of MVP Colony. Premium gated society with modern gym and 24h security."),
        ("Visakhapatnam", "Madhurawada",       2, 2, 1080, 5900000,  ["it-corridor", "metro-access", "parking"],       "Tech Park Residency",    "Walking distance to Vizag IT corridor. Covered parking, CCTV, and fibre broadband in every unit."),
        ("Visakhapatnam", "Rushikonda",        4, 3, 1850, 12400000, ["beach-view", "luxury", "smart-home"],           "Rushikonda Heights",     "Luxury smart home with direct beach view. Automated lighting, video door phone, and premium fittings."),
        ("Visakhapatnam", "Seethammadhara",    3, 2, 1300, 8200000,  ["family-friendly", "park-view", "play-area"],    "Green Valley Homes",     "Spacious family apartment near Seethammadhara park. Children's play area and well-maintained gardens."),
        ("Visakhapatnam", "Dwaraka Nagar",     2, 1,  950, 5400000,  ["work-from-home", "high-speed-internet", "security"], "Urban Comfort Flats", "Compact work-from-home ready flat in prime Dwaraka Nagar. Gigabit internet and 24h security."),
        ("Visakhapatnam", "Kommadi",           3, 2, 1250, 6800000,  ["gated-community", "solar-power", "green-space"],"Eco Living Apartments",  "Solar-powered eco-friendly complex in fast-growing Kommadi. Lush green corridors and rooftop garden."),
        ("Vijayawada",    "Benz Circle",       3, 2, 1320, 7200000,  ["city-centre", "metro-access", "parking"],       "Benz Circle Residency",  "Prime Benz Circle address. Metro connectivity, covered parking, and vibrant neighbourhood."),
        ("Vijayawada",    "Poranki",           2, 2, 1060, 5600000,  ["it-corridor", "gated-community", "gym"],        "Poranki IT Homes",       "Ideal for IT professionals in Poranki zone. Modern gym, gated complex, and fast internet."),
        ("Vijayawada",    "Moghalrajpuram",    4, 3, 1700, 10200000, ["luxury", "lake-view", "smart-home"],            "Krishna View Towers",    "Luxury apartment with Krishna river view. Smart home automation and premium interiors."),
        ("Vijayawada",    "Patamata",          3, 2, 1200, 6400000,  ["family-friendly", "park-view", "play-area"],    "Patamata Green Homes",   "Family-friendly society in Patamata with children's park, 24h water supply, and lift access."),
    ],
    # Sneha Lakshmi — Guntur & Tirupati
    [
        ("Guntur",   "Brodipet",          3, 2, 1280, 6200000,  ["city-centre", "gated-community", "security"],   "Brodipet Classic Homes", "Well-connected Brodipet address. Gated society with 24h security and covered parking."),
        ("Guntur",   "Nagarampalem",      2, 2, 1040, 5100000,  ["family-friendly", "park-view", "play-area"],    "Nagarampalem Residency", "Quiet residential pocket with children's park and good school zone nearby."),
        ("Guntur",   "Amaravati Road",    4, 3, 1780, 11600000, ["capital-region", "luxury", "smart-home"],       "Amaravati Skyline",      "Premium apartment on Amaravati Road. Smart home features and capital city connectivity."),
        ("Guntur",   "Pattabhipuram",     3, 2, 1220, 6600000,  ["gated-community", "gym", "solar-power"],        "Pattabhi Green Towers",  "Solar-powered gated complex with modern gym and rooftop terrace."),
        ("Guntur",   "Kothapet",          2, 1,  920, 4800000,  ["work-from-home", "high-speed-internet", "parking"], "Kothapet Smart Flats", "Affordable work-from-home flat with fibre broadband and covered parking."),
        ("Guntur",   "Arundelpet",        3, 2, 1300, 7100000,  ["city-centre", "metro-access", "clubhouse"],     "Arundelpet Heights",     "Central Guntur location near Arundelpet market. Clubhouse and metro access."),
        ("Tirupati", "Tiruchanur Road",   3, 2, 1350, 7600000,  ["pilgrimage-city", "gated-community", "gym"],    "Tirupati Serene Homes",  "Peaceful gated society near Tiruchanur Road. Modern gym and 24h security."),
        ("Tirupati", "Renigunta",         2, 2, 1080, 5800000,  ["airport-proximity", "metro-access", "parking"], "Renigunta Airport Flats","Close to Tirupati airport. Metro access, covered parking, and CCTV security."),
        ("Tirupati", "Alipiri",           4, 3, 1820, 12800000, ["hill-view", "luxury", "smart-home"],            "Alipiri Hill Residency", "Luxury smart home with Tirumala hill view. Premium fittings and automated systems."),
        ("Tirupati", "Korlagunta",        3, 2, 1240, 6900000,  ["family-friendly", "park-view", "play-area"],    "Korlagunta Family Homes","Family-oriented society with children's park and good connectivity to city centre."),
    ],
    # Kiran Varma — Nellore & Kurnool
    [
        ("Nellore",  "Pogathota",         3, 2, 1260, 5800000,  ["city-centre", "gated-community", "security"],   "Pogathota Classic Apts", "Prime Pogathota location in Nellore. Gated society with 24h security and lift access."),
        ("Nellore",  "Vedayapalem",       2, 2, 1020, 4600000,  ["family-friendly", "park-view", "solar-power"],  "Vedayapalem Green Homes","Solar-powered family complex with park view and children's play area."),
        ("Nellore",  "Santhapet",         4, 3, 1720, 9800000,  ["luxury", "lake-view", "smart-home"],            "Santhapet Lake Towers",  "Luxury apartment with Nellore lake view. Smart home automation and premium interiors."),
        ("Nellore",  "Magunta Layout",    3, 2, 1200, 6100000,  ["gated-community", "gym", "clubhouse"],          "Magunta Residency",      "Modern gated complex with gym and clubhouse in Magunta Layout."),
        ("Nellore",  "Brindavan Gardens", 2, 1,  900, 4200000,  ["work-from-home", "high-speed-internet", "parking"], "Brindavan Smart Flats","Affordable work-from-home flat near Brindavan Gardens with fibre broadband."),
        ("Nellore",  "Dargamitta",        3, 2, 1280, 6500000,  ["river-view", "gated-community", "security"],    "Dargamitta River Homes", "Pennar river view apartment in Dargamitta. Gated society with 24h security."),
        ("Kurnool",  "Bellary Road",      3, 2, 1300, 5600000,  ["city-centre", "gated-community", "gym"],        "Bellary Road Residency", "Well-connected Bellary Road address. Modern gym and gated complex."),
        ("Kurnool",  "Budhawarpet",       2, 2, 1040, 4800000,  ["family-friendly", "park-view", "play-area"],    "Budhawarpet Family Apts","Family-friendly society with children's park and good school zone."),
        ("Kurnool",  "Vaddageri",         4, 3, 1750, 9200000,  ["luxury", "smart-home", "clubhouse"],            "Vaddageri Luxury Towers","Premium luxury apartment with smart home features and rooftop clubhouse."),
        ("Kurnool",  "Srinivasa Nagar",   3, 2, 1220, 5900000,  ["gated-community", "solar-power", "green-space"],"Srinivasa Eco Homes",    "Solar-powered eco-friendly complex with green corridors and 24h water supply."),
    ],
    # Priya Nair — Rajahmundry & Kakinada
    [
        ("Rajahmundry", "Danavaipeta",    3, 2, 1340, 6600000,  ["godavari-view", "gated-community", "gym"],      "Godavari View Towers",   "Stunning Godavari river view from Danavaipeta. Premium gated society with modern gym."),
        ("Rajahmundry", "Innespeta",      2, 2, 1060, 5200000,  ["city-centre", "metro-access", "parking"],       "Innespeta City Homes",   "Central Rajahmundry location. Metro access, covered parking, and CCTV security."),
        ("Rajahmundry", "Morampudi",      4, 3, 1800, 11200000, ["luxury", "river-view", "smart-home"],           "Morampudi Luxury Apts",  "Luxury smart home with Godavari view. Automated systems and premium fittings."),
        ("Rajahmundry", "Rajamahendri",   3, 2, 1260, 7000000,  ["family-friendly", "park-view", "play-area"],    "Rajamahendri Green Homes","Family-friendly society with park view and children's play area."),
        ("Rajahmundry", "Tilak Road",     2, 1,  940, 4900000,  ["work-from-home", "high-speed-internet", "security"], "Tilak Road Smart Flats","Work-from-home ready flat with gigabit internet and 24h security."),
        ("Rajahmundry", "Pushkar Ghat",   3, 2, 1310, 7400000,  ["ghat-view", "gated-community", "clubhouse"],    "Pushkar Ghat Residency", "Scenic ghat view apartment in Rajahmundry. Gated complex with rooftop clubhouse."),
        ("Kakinada",    "Jagannaickpur",  3, 2, 1280, 6000000,  ["port-city", "gated-community", "gym"],          "Kakinada Port Homes",    "Modern gated society in Jagannaickpur. Gym, 24h security, and port city connectivity."),
        ("Kakinada",    "Suryaraopeta",   2, 2, 1040, 5000000,  ["family-friendly", "park-view", "solar-power"],  "Suryarao Green Apts",    "Solar-powered family complex with park view and children's play area."),
        ("Kakinada",    "Bhanugudi",      4, 3, 1760, 10400000, ["luxury", "sea-view", "smart-home"],             "Bhanugudi Sea Towers",   "Luxury smart home with Bay of Bengal view. Premium interiors and automated systems."),
        ("Kakinada",    "Ramanayyapeta",  3, 2, 1230, 6200000,  ["gated-community", "clubhouse", "parking"],      "Ramanayyapeta Residency","Well-maintained gated complex with clubhouse and ample parking."),
    ],
    # Arjun Mehta — Hyderabad & Bengaluru (non-AP metros)
    [
        ("Hyderabad", "Gachibowli",       3, 2, 1400, 10800000, ["it-corridor", "gated-community", "gym"],        "Gachibowli Tech Homes",  "HITEC City address with premium gym and rooftop infinity pool."),
        ("Hyderabad", "Kondapur",         2, 2, 1100,  9200000, ["metro-access", "security", "parking"],          "Kondapur Metro Flats",   "Metro Phase-2 corridor, 24h security, basement parking."),
        ("Hyderabad", "Madhapur",         3, 2, 1280,  9800000, ["work-from-home", "high-speed-internet", "clubhouse"], "Madhapur Signature",  "Co-working lounge, gigabit internet, near Cyber Towers."),
        ("Hyderabad", "Financial District",4,3, 1780, 15200000, ["luxury", "skyline-view", "smart-home"],         "Financial District Elite","Luxury smart home with Financial District skyline view."),
        ("Hyderabad", "Kukatpally",       2, 1,  980,  7800000, ["family-friendly", "park-view", "play-area"],    "Kukatpally Family Homes","KPHB colony, children's park, good school zone."),
        ("Bengaluru",  "Whitefield",      3, 2, 1420, 12200000, ["it-corridor", "gated-community", "gym"],        "Whitefield Premium Apts","Premium gated township with Olympic-size pool and gym."),
        ("Bengaluru",  "HSR Layout",      2, 2, 1120,  9800000, ["metro-access", "security", "parking"],          "HSR Metro Residency",    "HSR Layout hub — cafes, parks, and metro all within 1 km."),
        ("Bengaluru",  "Electronic City", 3, 2, 1260,  9100000, ["work-from-home", "high-speed-internet", "solar-power"], "Electronic City Homes","Fibre-ready, co-working lounge, 5 min from Infosys campus."),
        ("Bengaluru",  "Sarjapur Road",   4, 3, 1720, 13800000, ["luxury", "green-space", "smart-home"],          "Sarjapur Luxury Towers", "Eco-friendly luxury complex, solar panels, smart home automation."),
        ("Bengaluru",  "Yelahanka",       2, 1,  960,  8400000, ["family-friendly", "park-view", "play-area"],    "Yelahanka Green Homes",  "Quiet residential pocket, children's park, 24h water supply."),
    ],
    # Divya Rao — Mumbai & Chennai (non-AP metros)
    [
        ("Mumbai",  "Powai",              3, 2, 1380, 15200000, ["lake-view", "gated-community", "gym"],          "Powai Lake Heights",     "Overlooking Powai Lake with premium club facilities and 24/7 security."),
        ("Mumbai",  "Andheri East",       2, 2, 1080, 11600000, ["metro-access", "security", "parking"],          "Andheri Metro Nest",     "Walking distance to metro station, ideal for working professionals."),
        ("Mumbai",  "Thane West",         3, 2, 1300, 11200000, ["family-friendly", "park-view", "play-area"],    "Thane Parkside Towers",  "Spacious layout with dedicated children's play area and garden."),
        ("Mumbai",  "Navi Mumbai",        4, 3, 1820, 16800000, ["luxury", "smart-home", "clubhouse"],            "Navi Mumbai Elite",      "Smart home automation, premium fittings, rooftop clubhouse."),
        ("Mumbai",  "Kandivali East",     2, 1,  940,  9600000, ["work-from-home", "high-speed-internet", "solar-power"], "Kandivali Smart Flats","Dedicated co-working lounge and fibre broadband in every unit."),
        ("Chennai",  "OMR",               3, 2, 1320,  9400000, ["it-corridor", "lake-view", "smart-home"],       "OMR Tech Residency",     "IT corridor address, smart home features, lake-facing units."),
        ("Chennai",  "Anna Nagar",        2, 2, 1080,  8900000, ["gated-community", "gym", "metro-access"],       "Anna Nagar Premium Apts","Prime Anna Nagar location, walking distance to metro."),
        ("Chennai",  "Velachery",         3, 2, 1220,  8600000, ["metro-access", "security", "parking"],          "Velachery Metro Homes",  "Velachery metro station 400m away, covered parking."),
        ("Chennai",  "Porur",             4, 3, 1640, 12000000, ["work-from-home", "high-speed-internet", "clubhouse"], "Porur Signature Towers","Dedicated work-from-home pods, high-speed fibre, rooftop lounge."),
        ("Chennai",  "Sholinganallur",    2, 1,  920,  7900000, ["pet-friendly", "green-space", "solar-power"],   "Sholinganallur Eco Homes","Solar-powered, pet-friendly, near Sholinganallur lake."),
    ],
]

_IMGS = [f"prop_{str(i).zfill(2)}.jpg" for i in range(1, 26)]  # prop_01.jpg to prop_25.jpg
_N = len(_IMGS)


def _local_gallery(prop_index: int) -> tuple[str, list[str]]:
    main_name = _IMGS[prop_index % _N]
    gallery_names = [
        _IMGS[(prop_index + 1) % _N],
        _IMGS[(prop_index + 5) % _N],
        _IMGS[(prop_index + 11) % _N],
    ]
    base = "/uploads/properties/"
    main = base + main_name
    gallery = [main] + [base + g for g in gallery_names]
    return main, gallery


def _build_doc(prop_tuple: tuple, owner_id: str, owner_name: str, prop_index: int, now: datetime) -> dict:
    city, area, bhk, bathrooms, sqft, price, tags, title_suffix, description = prop_tuple
    title = f"{bhk} BHK {title_suffix}"
    image_url, gallery = _local_gallery(prop_index)
    created_at = now - timedelta(days=prop_index)
    return {
        "title": title,
        "description": (
            f"{description} Located in {area}, {city}. "
            "Features include lift access, visitor parking, 24/7 water supply, "
            "and a well-maintained common area suited for families and professionals."
        ),
        "city": city,
        "area_name": area,
        "bhk": bhk,
        "bathrooms": bathrooms,
        "square_feet": sqft,
        "price": float(price),
        "lifestyle_tags": tags,
        "image_url": image_url,
        "gallery_image_urls": gallery,
        "owner_id": owner_id,
        "current_owner_id": owner_id,
        "seller_name": owner_name,
        "status": "available",
        "is_available": True,
        "view_count": 10 + prop_index * 7,
        "agreement_url": None,
        "payment_method": None,
        "visit_slot": None,
        "reserved_for_user_id": None,
        "reservation_source": None,
        "pending_buyer_id": None,
        "pending_since": None,
        "created_at": created_at,
        "updated_at": created_at,
        "purchased_at": None,
        "resale_available_at": None,
        "is_dummy": True,
    }


async def seed() -> None:
    client = AsyncIOMotorClient(settings.mongodb_uri)
    db = client[settings.mongodb_db_name]
    now = datetime.now(UTC)

    for col in ["sessions", "recently_viewed", "emiApplications", "properties", "users"]:
        await db[col].delete_many({})
    print("[OK] All collections cleared")

    user_ids: list[str] = []
    for u in USERS:
        doc = {
            "name": u["name"],
            "email": u["email"].lower(),
            "phone": u["phone"],
            "hashed_password": hash_password(u["password"]),
            "role": "user",
            "is_active": True,
            "created_at": now,
            "updated_at": now,
            "is_dummy": True,
        }
        result = await db["users"].insert_one(doc)
        user_ids.append(str(result.inserted_id))
        print(f"  + User: {u['name']:<20} {u['email']:<38} {u['password']}")

    all_docs: list[dict] = []
    prop_index = 0
    for user_idx, (owner_id, u) in enumerate(zip(user_ids, USERS)):
        for prop_tuple in PROPERTIES_PER_USER[user_idx]:
            all_docs.append(_build_doc(prop_tuple, owner_id, u["name"], prop_index, now))
            prop_index += 1

    await db["properties"].insert_many(all_docs)
    client.close()

    ap_count = sum(
        1 for user_props in PROPERTIES_PER_USER[:4] for _ in user_props
    )
    print(f"\n[OK] Inserted {len(all_docs)} properties ({ap_count} from Andhra Pradesh, {len(all_docs)-ap_count} from other metros)")
    print("\n" + "=" * 68)
    print("SEED COMPLETE — login credentials")
    print("=" * 68)
    for u in USERS:
        print(f"  {u['name']:<20}  {u['email']:<38}  {u['password']}")
    print("=" * 68)
    print(f"Images: prop_01.jpg to prop_25.jpg from uploads/properties/")


if __name__ == "__main__":
    asyncio.run(seed())
