export const CEASED_BREEDS = ["English Bulldog", "French Bulldog"];

export const CEASED_BREED_MESSAGE =
  "Sorry, English Bulldogs and French Bulldogs cannot be selected. We have ceased training these breeds from 1 Dec 2026.";

export const isCeasedBreed = (breed) => CEASED_BREEDS.includes(breed);