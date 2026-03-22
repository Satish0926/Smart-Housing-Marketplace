export const LOCATION_DATA = {
  India: {
    "Andhra Pradesh": [
      "Visakhapatnam", "Vijayawada", "Tirupati", "Guntur", "Nellore",
      "Kurnool", "Rajahmundry", "Kakinada", "Kadapa", "Anantapur",
      "Chittoor", "Eluru", "Ongole", "Srikakulam", "Vizianagaram",
      "Bhimavaram", "Tenali", "Proddatur", "Hindupur", "Machilipatnam"
    ],
    "Telangana": [
      "Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam",
      "Ramagundam", "Mahbubnagar", "Nalgonda", "Adilabad", "Suryapet",
      "Miryalaguda", "Siddipet", "Jagtial", "Mancherial", "Kothagudem"
    ],
    "Karnataka": [
      "Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi",
      "Kalaburagi", "Ballari", "Vijayapura", "Shivamogga", "Tumakuru",
      "Davanagere", "Bidar", "Udupi", "Hassan", "Dharwad",
      "Chitradurga", "Raichur", "Bagalkot", "Gadag", "Yadgir"
    ],
    "Tamil Nadu": [
      "Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem",
      "Tirunelveli", "Tiruppur", "Vellore", "Erode", "Thoothukkudi",
      "Dindigul", "Thanjavur", "Ranipet", "Sivakasi", "Karur",
      "Udhagamandalam", "Hosur", "Nagercoil", "Kanchipuram", "Kumbakonam"
    ],
    "Maharashtra": [
      "Mumbai", "Pune", "Nagpur", "Nashik", "Aurangabad",
      "Solapur", "Amravati", "Kolhapur", "Sangli", "Jalgaon",
      "Akola", "Latur", "Dhule", "Ahmednagar", "Chandrapur",
      "Parbhani", "Ichalkaranji", "Jalna", "Ambarnath", "Bhiwandi"
    ],
    "Delhi": [
      "New Delhi", "Dwarka", "Rohini", "Janakpuri", "Laxmi Nagar",
      "Saket", "Vasant Kunj", "Pitampura", "Shahdara", "Karol Bagh",
      "Connaught Place", "Nehru Place", "Greater Kailash", "Mayur Vihar", "Preet Vihar"
    ],
    "Gujarat": [
      "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar",
      "Jamnagar", "Junagadh", "Gandhinagar", "Anand", "Navsari",
      "Morbi", "Nadiad", "Surendranagar", "Bharuch", "Mehsana",
      "Bhuj", "Porbandar", "Palanpur", "Valsad", "Amreli"
    ],
    "Rajasthan": [
      "Jaipur", "Jodhpur", "Kota", "Bikaner", "Ajmer",
      "Udaipur", "Bhilwara", "Alwar", "Bharatpur", "Sikar",
      "Pali", "Sri Ganganagar", "Tonk", "Barmer", "Churu",
      "Jhunjhunu", "Nagaur", "Hanumangarh", "Sawai Madhopur", "Chittorgarh"
    ],
    "Uttar Pradesh": [
      "Lucknow", "Kanpur", "Agra", "Varanasi", "Prayagraj",
      "Meerut", "Ghaziabad", "Noida", "Bareilly", "Aligarh",
      "Moradabad", "Saharanpur", "Gorakhpur", "Firozabad", "Jhansi",
      "Muzaffarnagar", "Mathura", "Rampur", "Shahjahanpur", "Farrukhabad"
    ],
    "West Bengal": [
      "Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri",
      "Bardhaman", "Malda", "Baharampur", "Habra", "Kharagpur",
      "Shantipur", "Dankuni", "Dhulian", "Ranaghat", "Haldia",
      "Raiganj", "Krishnanagar", "Nabadwip", "Medinipur", "Jalpaiguri"
    ],
    "Kerala": [
      "Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kollam",
      "Palakkad", "Alappuzha", "Malappuram", "Kannur", "Kasaragod",
      "Kottayam", "Idukki", "Wayanad", "Pathanamthitta", "Ernakulam"
    ],
    "Punjab": [
      "Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda",
      "Mohali", "Hoshiarpur", "Batala", "Pathankot", "Moga",
      "Abohar", "Malerkotla", "Khanna", "Phagwara", "Muktsar"
    ],
    "Haryana": [
      "Faridabad", "Gurgaon", "Panipat", "Ambala", "Yamunanagar",
      "Rohtak", "Hisar", "Karnal", "Sonipat", "Panchkula",
      "Bhiwani", "Sirsa", "Bahadurgarh", "Jind", "Thanesar"
    ],
    "Madhya Pradesh": [
      "Bhopal", "Indore", "Jabalpur", "Gwalior", "Ujjain",
      "Sagar", "Dewas", "Satna", "Ratlam", "Rewa",
      "Murwara", "Singrauli", "Burhanpur", "Khandwa", "Bhind"
    ],
    "Bihar": [
      "Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia",
      "Darbhanga", "Bihar Sharif", "Arrah", "Begusarai", "Katihar",
      "Munger", "Chhapra", "Bettiah", "Saharsa", "Sasaram"
    ],
    "Odisha": [
      "Bhubaneswar", "Cuttack", "Rourkela", "Brahmapur", "Sambalpur",
      "Puri", "Balasore", "Bhadrak", "Baripada", "Jharsuguda",
      "Jeypore", "Bargarh", "Paradip", "Phulbani", "Kendujhar"
    ]
  }
};

export const COUNTRIES = Object.keys(LOCATION_DATA);

export function getStates(country) {
  return country ? Object.keys(LOCATION_DATA[country] || {}) : [];
}

export function getCities(country, state) {
  return country && state ? (LOCATION_DATA[country]?.[state] || []) : [];
}
