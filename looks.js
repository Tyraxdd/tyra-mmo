// Everything a player picks about their character's appearance: hair, eye colour, accessories.
'use strict';

const HAIR_COLORS = [0x2e2a40, 0x6a4632, 0xa8632e, 0xf2c14e, 0xf0704a, 0xf28fb4, 0x8fd6c4, 0x5a8ae0, 0x9a6ad0, 0xe8e4f4];
const EYE_COLORS = ['#3f7fe0', '#2f9e76', '#7a5a30', '#c0459a', '#a04030', '#7a4ac0', '#5a6478', '#e09a20'];
const HAIR_STYLES = {
  male: ['Short', 'Spiky', 'Side Part', 'Buzz', 'Mohawk', 'Topknot', 'Bowl', 'Swept Back', 'Curly', 'Tied Back'],
  female: ['Bob', 'Long', 'Ponytail', 'Twin Tails', 'Buns', 'Braid', 'Pixie', 'Wavy', 'Side Tail', 'Ringlets'],
};
// Any number of these can be worn together.
const ACCESSORIES = ['Eye Patch', 'Glasses', 'Septum Ring', 'Nose Stud', 'Brow Piercing', 'Lip Ring', 'Earrings', 'Hair Bow'];

const defaultLook = () => ({ sex: 'male', hair: 0, hairColor: 1, eyeColor: 0, extras: [] });
const randomLook = () => {
  const any = list => Math.floor(Math.random() * list.length);
  const sex = Math.random() < 0.5 ? 'male' : 'female';
  return { sex, hair: any(HAIR_STYLES[sex]), hairColor: any(HAIR_COLORS), eyeColor: any(EYE_COLORS),
    extras: ACCESSORIES.filter(() => Math.random() < 0.12) };
};
