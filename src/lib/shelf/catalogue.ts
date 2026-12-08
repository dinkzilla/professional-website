// What is on the shelf: the name and words for each object. Kept apart from the objects' shapes
// (items.ts) so that a page can show these without loading three.js.

/** Something to read: part of an article from somewhere else, which the whole of is linked to. */
export interface Article {
	headline: string;
	standfirst: string;
	/** Who wrote it, as it is credited, and the day it was published, as it is given. */
	byline?: string;
	date?: string;
	sections: { heading?: string; paragraphs: string[] }[];
	source: { name: string; href: string };
}

/**
 * A picture in the manual: one of the screenshots saved in the assets' manual folder, by its
 * number there, or a part of one (`crop`: left, top, width and height, as shares of the picture).
 */
export interface Figure {
	art: number;
	crop?: [x: number, y: number, w: number, h: number];
	caption: string;
}

/** What is engraved on a plate, and where a press on the plate goes. */
export interface Inscription {
	/** What was won, who gave it, and when: a line to each. */
	award: string;
	givenBy: string;
	year: string;
	about: { name: string; href: string };
}

/** A thing with a name, and what is said about it. */
export interface Point {
	label: string;
	text: string;
}

/**
 * One thing on a page of the manual. They are printed down the page in the order given. Whatever
 * is said in one may link somewhere, written [so](https://example.com); the site's own address is
 * a link wherever it is named, without that.
 */
export type Block =
	| { kind: 'text'; text: string; lead?: boolean }
	/** What to do, in order: numbered, down the page. */
	| { kind: 'steps'; steps: Point[] }
	/** A picture the width of the page. */
	| { kind: 'figure'; figure: Figure }
	/** Two pictures side by side, made the same height. */
	| { kind: 'pair'; figures: [Figure, Figure] }
	/** Pictures down the page, each with what it shows beside it. */
	| { kind: 'rows'; rows: (Point & { figure: Figure })[] }
	/** Something to keep in mind, set apart. */
	| { kind: 'note'; note: Point }
	/** Short pieces side by side. */
	| { kind: 'columns'; columns: Point[] }
	/** Short pieces down the page, each named in the margin. */
	| { kind: 'list'; list: Point[] }
	/** Where to go: the site's address, as large as fits, with a line over it and, if wanted, one under. */
	| { kind: 'call'; over: string; under?: string };

export interface ManualPage {
	section: string;
	headline: string;
	blocks: Block[];
}

/** A booklet of instructions for something that is on the web, which every page of it sends you to. */
export interface Manual {
	title: string;
	/** What kind of booklet it is, as its cover says. */
	kind: string;
	tagline: string;
	site: { name: string; href: string };
	pages: ManualPage[];
}

/**
 * What the front sheet of a pad says about something that is on the web: one page of it, which
 * sends its reader there.
 */
export interface Pad {
	title: string;
	tagline: string;
	headline: string;
	/** What the thing does: a word for each, and a line about it. */
	points: Point[];
	/** Something to know besides, in small print. */
	note: string;
	/** What is said over the site's address. */
	call: string;
	site: { name: string; href: string };
	/** What is under the front sheet, for whoever cannot see the pad. */
	under: string;
}

export interface Entry {
	id: string;
	label: string;
	/** Placeholder copy for the panel shown when the object is picked up. */
	blurb: string;
	/** What the panel has to read in place of that, for an object that is something to read. */
	article?: Article;
	pad?: Pad;
	inscription?: Inscription;
}

export const catalogue: Entry[] = [
	{
		id: 'tv',
		label: 'tv',
		blurb: 'Shows what the video module is putting out.'
	},
	{
		id: 'video-module',
		label: 'video module',
		blurb: 'The knob and the switch work, and the tv shows the result.'
	},
	{
		id: 'skull',
		label: 'triceratops',
		blurb: 'Holds the books up.'
	},
	{
		// The opening of the museum's own account of a skull like this one being found: quoted, not
		// the whole of it, which is theirs and is linked to. It is printed on the clipping as well
		// (see items.ts).
		id: 'clipping',
		label: 'clipping',
		blurb: 'Rolled up and pushed into the eye socket.',
		article: {
			headline: 'Museum Scientists Discover a Complete Triceratops Skull',
			standfirst:
				'How a team of paleontologists, fossil preparators and interns came together to excavate one of the largest fossils the Museum has ever collected',
			byline: 'By Jordan Cooper',
			date: '10/6/2025',
			// The opening of it, as far as is kept here. A clipping prints as much of this as it has
			// paper for, and stops at the end of a paragraph.
			sections: [
				{
					paragraphs: [
						'To a team of Denver Museum of Nature & Science paleontologists, fossil preparators and interns, the hillside of a desolate stretch of the Hell Creek badlands of North Dakota in the dead of summer felt like paradise. Awaiting them was a once-in-a-lifetime opportunity to excavate and collect a complete Triceratops skull, including the lower jaw, neck and a variety of vertebrae and rib bones.',
						'Pieces of Triceratops skulls and shields are common in the area – scattered like bits of hard candy across the mottled terrain – however, finding a complete skull with lower jaws and an articulated neck is vanishingly rare. “You just don\'t have that many 100 percent complete skulls of any dinosaur, and this one is literally 100 percent complete,” said Dr. Tyler Lyson, senior curator of vertebrate paleontology, who led the expedition.',
						'In a stroke of good fortune, this incredible find was located on public lands managed by the U.S.D.A. Forest Service, which agreed to partner with the Museum to collect the fossil.',
						'Prying this year’s discovery from the earth and bringing it home would require not only brute force but also creative problem solving, an assortment of heavy-duty machinery, several modes of transportation and most importantly, teamwork.',
						'Thankfully, over 50 interns, students and collaborators representing 21 colleges and four continents joined the dig this year. Interns provide the raw power, energy and grit as well as critical thinking skills that help bring large-scale excavation projects at the Museum to fruition. In fact, it was an intern who made the initial discovery during the 2024 field season.',
						'“Interns and students are the engine that makes our field program and lab program tick. Every single step is powered by young people psyched about fossils,” Museum fossil preparator Salvador Bastien said.',
						'The dig site was dominated by an enthusiasm that only a team of young, eager fossil hunters can muster – a dozen or so interns at a time would claw the earth with shovels, pickaxes and rock hammers, dragging mounds of dirt piled atop a tarp unceremoniously over the edge and pausing periodically to do fine brush work or marvel at the latest discovery. They would pass the time by singing acapella, doing celebrity impressions and challenging each other to consume as many energy drinks as they could stomach.',
						'The experience was not only memorable for the interns but could open doors into careers in paleontology and the sciences that never would have existed otherwise. “Being able to do field work as well as lab work and learn from amazing people at the Museum has really changed my focus on what I think I want to do and opened up more opportunities and possibilities of things I could do in future lives,” said intern Marisa Luft.',
						'The excavation team, which was largely composed of interns, was charged with digging a Triceratops-sized hole – larger than an African elephant – out of the impossibly hard-packed sand that provides an ideal medium for preservation. Wielding a 70-pound jackhammer called “The Brute,” the team spent two days removing the overburden before beginning to use finer tools.'
					]
				}
			],
			source: {
				name: 'Denver Museum of Nature & Science',
				href: 'https://www.dmns.org/catalyst/museum-stories/museum-scientists-discover-a-complete-triceratops-skull/'
			}
		}
	},
	...['one', 'two', 'three', 'four', 'five'].map((n, i) => ({
		id: `book-${i + 1}`,
		label: `book ${n}`,
		blurb: 'Placeholder: what this book is about.'
	})),
	{
		id: 'trophy',
		label: 'trophy',
		blurb: 'The Moonshot Award, 2026, from the RVA Civic Hack-a-thon. The photo clipped to it is a placeholder.',
		// On the plate on its plinth (see objects/plate.ts), which is a link to the hack-a-thon's own
		// account of what was made at it.
		inscription: {
			award: 'Moonshot Award',
			givenBy: 'RVA Civic Hack-a-thon',
			year: '2026',
			about: { name: 'rvahacks.org', href: 'https://rvahacks.org/ideas' }
		}
	},
	...['one', 'two'].map((n, i) => ({
		id: `tape-${i + 1}`,
		label: `tape ${n}`,
		blurb: 'Placeholder: what is on this tape.'
	})),
	{
		id: 'mothersheet',
		label: 'mothersheet',
		blurb: 'A character sheet for Mothership, in its box.'
	},
	{
		// The pad in the box: blank character sheets to tear off, under a front sheet that says what
		// mothersheet.com is. What that sheet says is here, and is printed on it (see objects/pad.ts).
		id: 'manual',
		label: 'pad',
		blurb: 'In the box, on top: a pad of character sheets.',
		pad: {
			// The front sheet's own words are in objects/explainer/copy.json, and it is drawn by
			// objects/explainer.ts. These are what is said in their place to whoever cannot see it:
			// what it shows, with its four diagrams told by their numbers. They are not kept in step
			// with copy.json by anything: change them with it.
			title: 'Mothersheet',
			tagline: 'A character sheet for the Mothership RPG.',
			headline: 'Everything can be edited!',
			points: [
				{
					label: 'Play mode',
					text: 'Only edit what play impacts. Stress, Health, Conditions, Items, Notes. Saves automatically.'
				},
				{
					label: 'Edit mode',
					text: 'Edit everything else. Max Health, Wounds, Trinket, Trauma Response, Carrying Capacity, etc. Saves manually.'
				},
				{
					label: 'Firing weapons',
					text: 'Each fire spends a shot: 3 of 3, then 2 of 3, then 1 of 3.'
				},
				{
					label: 'Reloading',
					text: 'A gun at 0 of 3 shots, with 2 ammo. Reload fills it, to 3 of 3, and spends 1 ammo, leaving 1.'
				},
				{
					label: 'Armor',
					text: 'Armor rated 3 breaks to 0 on a hit. Broken, Repair brings it back to 3.'
				},
				{
					label: 'Storage locker',
					text: 'Broken armor goes back and forth between Equipment (limited slots) and the Locker (unlimited space), still broken in both.'
				},
				{ label: 'Conditions', text: 'Track treatment progession.' },
				{ label: 'Skills', text: 'The full skill tree plus custom skill support.' },
				{ label: 'Shore Leave', text: 'From the beta, because my table liked it.' },
				{ label: 'Custom Items', text: 'Including consumables, guns, and armor.' },
				{ label: 'Cloud saves', text: 'Access from anywhere with a Google sign-in.' }
			],
			// Not on the sheet, where the game's name is a link to the game's own site. That link is
			// not offered where this is read out, so what the game is is said.
			note: 'Mothership is a sci-fi horror tabletop RPG from Tuesday Knight Games.',
			call: 'Roll a character at',
			site: { name: 'mothersheet.com', href: 'https://mothersheet.com' },
			under: 'Under this sheet is a tear-away pad of blank character sheets, on a cardboard back.'
		}
	},
	...['one', 'two', 'three', 'four', 'five', 'six', 'seven'].map((n, i) => ({
		id: `flier-${i + 1}`,
		label: `flier ${n}`,
		blurb: 'A flier for a show in Richmond.'
	})),
	{
		// The way back to the work side: a tap on it goes there (see routes/personal). It is never
		// picked up, so its blurb is not shown.
		id: 'tie',
		label: 'tie',
		blurb: 'Still tied, for getting back into quickly.'
	},
	{
		id: 'cassette-deck',
		label: 'cassette player',
		blurb: 'Plays the tape. The transport buttons work.'
	}
];

/**
 * What the booklet says that was in the game's box before the pad was: how mothersheet.com works,
 * a page to each part of it, printed with the screenshots in the assets' manual folder (see
 * manual.ts). Nothing on the site uses it now: it is kept with the booklet (see
 * objects/booklet.ts), in case that is wanted again.
 */
export const playersManual: Manual = {
	title: 'Mothersheet',
	kind: 'Player’s Manual',
	tagline: 'A character sheet for the Mothership RPG.',
	site: { name: 'mothersheet.com', href: 'https://mothersheet.com' },
	pages: [
		{
			section: 'What it is',
			headline: 'Your sheet, in a browser.',
			blocks: [
				{
					kind: 'text',
					lead: true,
					// The link is to the game's own site, at its publisher's.
					text: '[Mothership](https://www.mothershiprpg.com/) is a sci-fi horror tabletop RPG from Tuesday Knight Games. Mothersheet is a character sheet for it that lives at mothersheet.com.'
				},
				{
					kind: 'text',
					text: 'It rolls your character, tracks everything that changes at the table, and keeps it all between sessions. There is nothing to install, and signing in brings up your sheet on any computer.'
				},
				{ kind: 'figure', figure: { art: 1, caption: 'A finished sheet in play mode' } }
			]
		},
		{
			section: 'Getting started',
			headline: 'Four steps to a character.',
			blocks: [
				{
					kind: 'steps',
					steps: [
						{
							label: 'Open the site',
							text: 'Go to mothersheet.com in any browser.'
						},
						{
							label: 'Sign in with Google',
							text: 'Your sheet is tied to your Google sign-in, so there is no new account to create and no password to remember.'
						},
						{
							label: 'Follow the wizard',
							text: 'Choose your class, stat adjustments and skills. The wizard rolls every value and gives you a random loadout.'
						},
						{
							label: 'Start playing',
							text: 'The wizard ends on your finished sheet. Everything on it can still be changed, so no roll is final.'
						}
					]
				},
				{
					kind: 'note',
					note: {
						label: 'What is stored',
						text: 'Your Google ID and the character sheet that goes with it. Nothing else.'
					}
				}
			]
		},
		{
			section: 'Play and edit',
			headline: 'Color means clickable.',
			blocks: [
				{
					kind: 'text',
					lead: true,
					text: 'The sheet has two modes. In both, whatever is in color is what you can click.'
				},
				{
					kind: 'text',
					text: 'Play mode is for the table. The color is on what changes during a session: stress, health, conditions, ammo and notes.'
				},
				{
					kind: 'text',
					text: 'Edit mode is for the character itself. Click the blue pencil at the top left, and the color moves to everything else: name, class, stats, saves, skills and item slots.'
				},
				{
					kind: 'pair',
					figures: [
						{ art: 1, crop: [0.004, 0, 0.329, 0.45], caption: 'Play mode' },
						{ art: 2, crop: [0.004, 0, 0.329, 0.45], caption: 'Edit mode' }
					]
				},
				{
					kind: 'note',
					note: {
						label: 'Saving',
						text: 'Play mode saves every change as you make it. Edit mode saves nothing until you click the save button, which also returns you to play mode.'
					}
				}
			]
		},
		{
			section: 'Equipment',
			headline: 'Carry some. Store the rest.',
			blocks: [
				{
					kind: 'text',
					lead: true,
					text: 'You start with one item slot for every five points of Strength, rounded up. Edit mode can raise or lower that, to a maximum of ten. Anything you are not carrying goes in your storage locker.'
				},
				{
					kind: 'rows',
					rows: [
						{
							label: 'Putting it down',
							text: 'Remove an item and you are asked what to do with it: drop it for good, or store it in the locker.',
							figure: { art: 3, caption: 'Removing an item' }
						},
						{
							label: 'Picking it up',
							text: 'Click an empty slot to fill it, with a new item or with one from storage.',
							figure: { art: 4, caption: 'Filling a slot' }
						},
						{
							label: 'The locker',
							text: 'Choosing storage opens the locker. It has no limit, and it remembers the state, quantity and ammo of everything in it: here, one custom gun with no shots left.',
							figure: { art: 5, caption: 'The storage locker' }
						}
					]
				}
			]
		},
		{
			section: 'Items, armor and weapons',
			headline: 'Make it. Break it. Reload it.',
			blocks: [
				{
					kind: 'text',
					lead: true,
					text: 'Most standard gear is built in. For anything else, make a custom item: armor, a consumable or a weapon.'
				},
				{
					kind: 'pair',
					figures: [
						{ art: 6, caption: 'Making custom armor' },
						{ art: 7, crop: [0, 0.021, 1, 0.979], caption: 'Broken armor, awaiting repair' }
					]
				},
				{
					kind: 'columns',
					columns: [
						{
							label: 'Armor',
							text: 'When your armor takes a hit, click the armor shield to mark it broken. It stays broken until you repair it.'
						},
						{
							label: 'Weapons',
							text: 'Click the shot count or the lightning bolt to spend a shot. The up arrows reload the weapon from the ammo you are carrying.'
						}
					]
				}
			]
		},
		{
			section: 'Everything else',
			headline: 'The rest of the sheet.',
			blocks: [
				{
					kind: 'list',
					list: [
						{
							label: 'Skills',
							text: 'The skill tree tracks which skills you qualify for. The standard skills are all included, and you can add your own.'
						},
						{
							label: 'Conditions',
							text: 'The standard conditions are built in. Add custom ones for anything else your Warden hands out.'
						},
						{
							label: 'Shore leave',
							text: 'Training and treatment work as they did in the original beta rules. If your table does not use them, ignore them.'
						},
						{
							label: 'Death',
							text: 'When your health reaches zero, you choose: revive the character, or roll a new one.'
						},
						{
							label: 'Notes',
							text: 'Room for anything the sheet does not track.'
						}
					]
				},
				{
					kind: 'call',
					over: 'Roll a character at'
				}
			]
		}
	]
};
