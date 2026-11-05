import { Alert, Linking } from "react-native";
import { Ambulance, Droplet, Flame, Hospital, Landmark, LucideIcon, Shield, Siren, Zap } from "lucide-react-native";

export type Contact = {
  key: string;
  name: string;
  detail?: string;
  icon: LucideIcon;
  numbers: string[];
};

export type Category = {
  key: string;
  label: string;
  icon: LucideIcon;
  contacts: Contact[];
};

// Public numbers from the Batangas City Government emergency directory
// (batangascity.gov.ph, updated 19 May 2026) and the public barangay
// officials listing. Landlines are shown with the 043 area code.
export const CATEGORIES: Category[] = [
  {
    key: "barangay",
    label: "Barangay & city government",
    icon: Landmark,
    contacts: [
      {
        key: "tabangao-ambulong",
        name: "Barangay Tabangao Ambulong",
        detail: "Punong Barangay Manolo V. Macatangay • Barangay Hall",
        icon: Landmark,
        numbers: ["0917-877-6619", "043-402-1880"],
      },
      {
        key: "mayors-action-center",
        name: "Mayor's Action Center",
        detail: "Batangas City Hall desk",
        icon: Landmark,
        numbers: ["043-723-1511"],
      },
    ],
  },
  {
    key: "rescue",
    label: "Rescue & security",
    icon: Shield,
    contacts: [
      {
        key: "bfp",
        name: "Batangas City Fire Station",
        detail: "BFP • fire and rescue",
        icon: Flame,
        numbers: ["043-425-7163", "0915-602-1984"],
      },
      {
        key: "pnp",
        name: "Batangas Component Police Station",
        detail: "PNP • police assistance",
        icon: Shield,
        numbers: ["043-723-2030", "0916-429-1515", "0999-694-6805"],
      },
      {
        key: "cdrrmo",
        name: "CDRRMO Batangas City",
        detail: "City Disaster Risk Reduction & Management Office • 24/7",
        icon: Siren,
        numbers: ["0999-222-6626", "043-702-3902"],
      },
    ],
  },
  {
    key: "hospitals",
    label: "Hospitals & medical",
    icon: Ambulance,
    contacts: [
      { key: "bmc", name: "Batangas Medical Center", detail: "Public hospital", icon: Hospital, numbers: ["043-723-0911"] },
      { key: "stpatriks", name: "St. Patrick's Hospital & Medical Center", icon: Hospital, numbers: ["043-723-1605"] },
      { key: "nazareth", name: "Jesus of Nazareth Hospital", icon: Hospital, numbers: ["043-723-4144"] },
      { key: "goldengate", name: "Golden Gate General Hospital", icon: Hospital, numbers: ["043-723-2508"] },
      { key: "bhsmc", name: "Batangas Healthcare Specialists Medical Center", icon: Hospital, numbers: ["043-403-8642"] },
      { key: "uscdl", name: "United Doctors of St. Camillus de Lellis Hospital", icon: Hospital, numbers: ["0918-994-2074"] },
    ],
  },
  {
    key: "utilities",
    label: "Utilities",
    icon: Zap,
    contacts: [
      { key: "meralco", name: "MERALCO Batangas City", detail: "power outages and line hazards", icon: Zap, numbers: ["16211", "1622-2874"] },
      { key: "npc", name: "NPC National Highway", detail: "transmission line concerns", icon: Zap, numbers: ["043-300-3592"] },
      { key: "primewater", name: "PrimeWater Batangas City", detail: "water service", icon: Droplet, numbers: ["0949-414-2633", "043-980-6928"] },
    ],
  },
];

export function contactByKey(key: string): Contact | undefined {
  return CATEGORIES.flatMap((category) => category.contacts).find((contact) => contact.key === key);
}

export const dial = (display: string) => {
  const url = `tel:${display.replace(/[^0-9+]/g, "")}`;
  Linking.openURL(url).catch(() =>
    Alert.alert("Call this number", `${display}\n\nYour device could not open the dialer. Please call this number manually.`)
  );
};
