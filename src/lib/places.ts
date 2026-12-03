/**
 * Kerala districts, their taluks (sub-districts) and reference towns.
 * The form uses taluks as a dependent select and towns as suggestions; the
 * place field stays free text because not every locality is listed here.
 */
export interface District {
  name: string;
  taluks: string[];
  towns: string[];
}

export const KERALA: District[] = [
  {
    name: 'Thiruvananthapuram',
    taluks: ['Thiruvananthapuram', 'Chirayinkeezhu', 'Neyyattinkara', 'Nedumangad', 'Varkala', 'Kattakada'],
    towns: ['Thiruvananthapuram', 'Kazhakkoottam', 'Kovalam', 'Neyyattinkara', 'Nedumangad', 'Varkala', 'Attingal', 'Vizhinjam', 'Technopark', 'Sreekariyam', 'East Fort', 'Pattom'],
  },
  {
    name: 'Kollam',
    taluks: ['Kollam', 'Karunagappally', 'Kunnathur', 'Pathanapuram', 'Kottarakkara', 'Punalur'],
    towns: ['Kollam', 'Karunagappally', 'Kottarakkara', 'Punalur', 'Chathannoor', 'Paravur', 'Sasthamkotta', 'Anchal', 'Kundara'],
  },
  {
    name: 'Pathanamthitta',
    taluks: ['Pathanamthitta', 'Adoor', 'Ranni', 'Kozhencherry', 'Mallappally', 'Thiruvalla'],
    towns: ['Pathanamthitta', 'Thiruvalla', 'Adoor', 'Ranni', 'Kozhencherry', 'Mallappally', 'Pandalam', 'Konni'],
  },
  {
    name: 'Alappuzha',
    taluks: ['Alappuzha', 'Chengannur', 'Karthikappally', 'Kuttanad', 'Mavelikkara', 'Cherthala'],
    towns: ['Alappuzha', 'Cherthala', 'Kayamkulam', 'Mavelikkara', 'Chengannur', 'Haripad', 'Ambalapuzha', 'Mararikulam'],
  },
  {
    name: 'Kottayam',
    taluks: ['Kottayam', 'Changanassery', 'Kanjirappally', 'Meenachil', 'Vaikom'],
    towns: ['Kottayam', 'Changanassery', 'Pala', 'Vaikom', 'Ettumanoor', 'Kanjirappally', 'Ponkunnam', 'Kumarakom'],
  },
  {
    name: 'Idukki',
    taluks: ['Devikulam', 'Udumbanchola', 'Peerumade', 'Thodupuzha', 'Idukki'],
    towns: ['Thodupuzha', 'Munnar', 'Adimali', 'Kattappana', 'Painavu', 'Devikulam', 'Cheruthoni', 'Vandanmedu'],
  },
  {
    name: 'Ernakulam',
    taluks: ['Ernakulam', 'Kanayannur', 'Kochi', 'Paravur', 'Aluva', 'Muvattupuzha', 'Kunnathunad'],
    towns: ['Kochi', 'Ernakulam', 'Edappally', 'Kakkanad', 'Aluva', 'Angamaly', 'Perumbavoor', 'Muvattupuzha', 'Fort Kochi', 'Vyttila', 'Thrippunithura', 'North Paravur', 'Kalamassery'],
  },
  {
    name: 'Thrissur',
    taluks: ['Thrissur', 'Chalakudy', 'Kodungallur', 'Ollur', 'Wadakkanchery'],
    towns: ['Thrissur', 'Chalakudy', 'Kodungallur', 'Guruvayur', 'Irinjalakuda', 'Kunnamkulam', 'Chavakkad', 'Ollur', 'Wadakkanchery'],
  },
  {
    name: 'Palakkad',
    taluks: ['Palakkad', 'Alathur', 'Chittur', 'Mannarkkad', 'Ottapalam', 'Pattambi'],
    towns: ['Palakkad', 'Ottapalam', 'Shoranur', 'Chittur', 'Mannarkkad', 'Alathur', 'Pattambi', 'Cherpulassery'],
  },
  {
    name: 'Malappuram',
    taluks: ['Malappuram', 'Tirur', 'Ponnani', 'Perinthalmanna', 'Nilambur', 'Kondotty', 'Tirurangadi'],
    towns: ['Malappuram', 'Manjeri', 'Tirur', 'Perinthalmanna', 'Nilambur', 'Ponnani', 'Kottakkal', 'Kondotty', 'Edappal'],
  },
  {
    name: 'Kozhikode',
    taluks: ['Kozhikode', 'Koyilandy', 'Vadakara', 'Thamarassery'],
    towns: ['Kozhikode', 'Vadakara', 'Koyilandy', 'Thamarassery', 'Feroke', 'Ramanattukara', 'Mavoor', 'Kunnamangalam'],
  },
  {
    name: 'Wayanad',
    taluks: ['Vythiri', 'Mananthavady', 'Sulthan Bathery'],
    towns: ['Kalpetta', 'Mananthavady', 'Sulthan Bathery', 'Vythiri', 'Meppadi', 'Panamaram'],
  },
  {
    name: 'Kannur',
    taluks: ['Kannur', 'Taliparamba', 'Thalassery', 'Iritty', 'Payyanur'],
    towns: ['Kannur', 'Thalassery', 'Payyanur', 'Taliparamba', 'Iritty', 'Mattannur', 'Kuthuparamba', 'Panoor'],
  },
  {
    name: 'Kasaragod',
    taluks: ['Kasaragod', 'Hosdurg', 'Vellarikundu', 'Manjeshwaram'],
    towns: ['Kasaragod', 'Kanhangad', 'Hosdurg', 'Manjeshwaram', 'Uppala', 'Bekal', 'Nileshwar'],
  },
];

export const DISTRICT_NAMES: string[] = KERALA.map((district) => district.name);

export function taluksFor(district: string): string[] {
  return KERALA.find((entry) => entry.name === district)?.taluks ?? [];
}

export function townsFor(district: string): string[] {
  return KERALA.find((entry) => entry.name === district)?.towns ?? [];
}

export const TOTAL_DISTRICTS = KERALA.length;
export const TOTAL_TALUKS = KERALA.reduce((sum, district) => sum + district.taluks.length, 0);
