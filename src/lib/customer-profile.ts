export type CustomerProfile = {
  name: string;
  phone: string;
  address: string;
  neighborhood: string;
};

const KEY = "speedrepas.profile.v1";

export function getCustomerProfile(): CustomerProfile {
  if (typeof window === "undefined") {
    return { name: "", phone: "", address: "", neighborhood: "" };
  }
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { name: "", phone: "", address: "", neighborhood: "" };
    const parsed = JSON.parse(raw) as Partial<CustomerProfile>;
    return {
      name: parsed.name ?? "",
      phone: parsed.phone ?? "",
      address: parsed.address ?? "",
      neighborhood: parsed.neighborhood ?? "",
    };
  } catch {
    return { name: "", phone: "", address: "", neighborhood: "" };
  }
}

export function saveCustomerProfile(profile: CustomerProfile) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(profile));
}
