/**
 * The daily quote on Today: one a day by calendar date, the same for
 * everyone. A curated list of short, real quotes on effort, learning, rest
 * and kindness. Only quotes with a known source made the list: famous lines
 * that are usually misattributed (the Einstein "insanity" line, Gandhi's
 * "be the change", Churchill on success...) were left out on purpose, and a
 * few are credited to who really said them rather than who they're pinned on.
 */
export type Quote = { text: string; by: string };

export const QUOTES: Quote[] = [
  // Effort
  { text: "Ever tried. Ever failed. No matter. Try again. Fail again. Fail better.", by: "Samuel Beckett" },
  { text: "Far and away the best prize that life offers is the chance to work hard at work worth doing.", by: "Theodore Roosevelt" },
  { text: "Do what you can, with what you have, where you are.", by: "Squire Bill Widener, quoted by Theodore Roosevelt" },
  { text: "The best way out is always through.", by: "Robert Frost" },
  { text: "Fall seven times, stand up eight.", by: "Japanese proverb" },
  { text: "A journey of a thousand miles begins with a single step.", by: "Lao Tzu" },
  { text: "Not everything that is faced can be changed, but nothing can be changed until it is faced.", by: "James Baldwin" },
  { text: "Amateurs sit and wait for inspiration, the rest of us just get up and go to work.", by: "Stephen King" },
  { text: "The impediment to action advances action. What stands in the way becomes the way.", by: "Marcus Aurelius" },
  { text: "Waste no more time arguing about what a good man should be. Be one.", by: "Marcus Aurelius" },
  { text: "While we are postponing, life speeds by.", by: "Seneca" },
  { text: "First say to yourself what you would be; and then do what you have to do.", by: "Epictetus" },
  { text: "Knowing is not enough; we must apply. Willing is not enough; we must do.", by: "Johann Wolfgang von Goethe" },
  { text: "It is not enough to be industrious; so are the ants. What are you industrious about?", by: "Henry David Thoreau" },
  { text: "Genius is one per cent inspiration and ninety-nine per cent perspiration.", by: "Thomas Edison" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", by: "Robert Collier" },
  { text: "You can't wait for inspiration. You have to go after it with a club.", by: "Jack London" },
  { text: "You miss 100% of the shots you don't take.", by: "Wayne Gretzky" },
  { text: "Hard work beats talent when talent doesn't work hard.", by: "Tim Notke" },
  { text: "I've failed over and over and over again in my life. And that is why I succeed.", by: "Michael Jordan" },
  { text: "I can accept failure, everyone fails at something. But I can't accept not trying.", by: "Michael Jordan" },
  { text: "We are what we repeatedly do. Excellence, then, is not an act, but a habit.", by: "Will Durant" },
  { text: "If a thing is worth doing, it is worth doing badly.", by: "G. K. Chesterton" },
  { text: "Small deeds done are better than great deeds planned.", by: "Peter Marshall" },
  { text: "Little by little, one travels far.", by: "Spanish proverb" },
  { text: "All we have to decide is what to do with the time that is given us.", by: "J. R. R. Tolkien" },
  { text: "You must do the thing you think you cannot do.", by: "Eleanor Roosevelt" },
  { text: "Do one thing every day that scares you.", by: "Mary Schmich" },
  { text: "Our greatest glory is not in never falling, but in rising every time we fall.", by: "Oliver Goldsmith" },
  { text: "Practice isn't the thing you do once you're good. It's the thing you do that makes you good.", by: "Malcolm Gladwell" },
  { text: "Courage doesn't always roar. Sometimes courage is the quiet voice at the end of the day saying, “I will try again tomorrow.”", by: "Mary Anne Radmacher" },
  { text: "The best is the enemy of the good.", by: "Voltaire" },
  { text: "Slow and steady wins the race.", by: "Aesop" },
  { text: "One today is worth two tomorrows.", by: "Benjamin Franklin" },
  { text: "Lost time is never found again.", by: "Benjamin Franklin" },
  { text: "Well done is better than well said.", by: "Benjamin Franklin" },
  { text: "Diligence is the mother of good luck.", by: "Benjamin Franklin" },
  { text: "The best preparation for tomorrow is doing your best today.", by: "H. Jackson Brown Jr." },
  { text: "Don't watch the clock; do what it does. Keep going.", by: "Sam Levenson" },
  { text: "There are no shortcuts to any place worth going.", by: "Beverly Sills" },
  { text: "Talent is a pursued interest. Anything that you're willing to practice, you can do.", by: "Bob Ross" },
  { text: "Whether you think you can, or you think you can't, you're right.", by: "Henry Ford" },
  { text: "Failure is simply the opportunity to begin again, this time more intelligently.", by: "Henry Ford" },
  { text: "Nothing is particularly hard if you divide it into small jobs.", by: "Henry Ford" },
  { text: "Well begun is half done.", by: "Aristotle" },
  { text: "Great works are performed not by strength but by perseverance.", by: "Samuel Johnson" },
  { text: "Nothing will ever be attempted if all possible objections must first be overcome.", by: "Samuel Johnson" },
  { text: "If opportunity doesn't knock, build a door.", by: "Milton Berle" },
  { text: "The most effective way to do it, is to do it.", by: "Amelia Earhart" },
  { text: "I attribute my success to this: I never gave or took any excuse.", by: "Florence Nightingale" },
  { text: "If you don't like the road you're walking, start paving another one.", by: "Dolly Parton" },
  { text: "Find out who you are and do it on purpose.", by: "Dolly Parton" },
  { text: "Your present circumstances don't determine where you can go; they merely determine where you start.", by: "Nido Qubein" },
  { text: "Persistence is to the character of man as carbon is to steel.", by: "Napoleon Hill" },
  { text: "Motivation is what gets you started. Habit is what keeps you going.", by: "Jim Ryun" },
  { text: "Discipline is the bridge between goals and accomplishment.", by: "Jim Rohn" },
  { text: "Don't wish it were easier, wish you were better.", by: "Jim Rohn" },
  { text: "Do not let what you cannot do interfere with what you can do.", by: "John Wooden" },
  { text: "Be quick, but don't hurry.", by: "John Wooden" },
  { text: "Things work out best for those who make the best of how things work out.", by: "John Wooden" },
  { text: "Champions keep playing until they get it right.", by: "Billie Jean King" },
  { text: "Hard days are the best because that's when champions are made.", by: "Gabby Douglas" },
  { text: "Fortune favours the brave.", by: "Terence" },
  { text: "They can because they think they can.", by: "Virgil" },
  { text: "Life is like riding a bicycle. To keep your balance you must keep moving.", by: "Albert Einstein" },
  { text: "Character cannot be developed in ease and quiet. Only through experience of trial and suffering can the soul be strengthened.", by: "Helen Keller" },
  { text: "Optimism is the faith that leads to achievement.", by: "Helen Keller" },
  { text: "Mistakes are a fact of life. It is the response to the error that counts.", by: "Nikki Giovanni" },
  { text: "I am not afraid of storms, for I am learning how to sail my ship.", by: "Louisa May Alcott" },
  { text: "Never be limited by other people's limited imaginations.", by: "Mae Jemison" },
  { text: "I have learned over the years that when one's mind is made up, this diminishes fear.", by: "Rosa Parks" },
  { text: "The moment you doubt whether you can fly, you cease for ever to be able to do it.", by: "J. M. Barrie" },
  { text: "You have brains in your head. You have feet in your shoes. You can steer yourself any direction you choose.", by: "Dr. Seuss" },
  // Learning
  { text: "The more that you read, the more things you will know. The more that you learn, the more places you'll go.", by: "Dr. Seuss" },
  { text: "Philosophy begins in wonder.", by: "Plato" },
  { text: "The mind does not require filling like a bottle, but rather, like wood, it only requires kindling.", by: "Plutarch" },
  { text: "What we have to learn to do, we learn by doing.", by: "Aristotle" },
  { text: "There is no royal road to geometry.", by: "Euclid" },
  { text: "If you want to improve, be content to be thought foolish and stupid.", by: "Epictetus" },
  { text: "I have no special talents. I am only passionately curious.", by: "Albert Einstein" },
  { text: "The important thing is not to stop questioning. Curiosity has its own reason for existing.", by: "Albert Einstein" },
  { text: "Nothing in life is to be feared, it is only to be understood.", by: "Marie Curie" },
  { text: "Research is formalized curiosity. It is poking and prying with a purpose.", by: "Zora Neale Hurston" },
  { text: "The first principle is that you must not fool yourself, and you are the easiest person to fool.", by: "Richard Feynman" },
  { text: "If you want to be a writer, you must do two things above all others: read a lot and write a lot.", by: "Stephen King" },
  { text: "You can't use up creativity. The more you use, the more you have.", by: "Maya Angelou" },
  { text: "An expert is a person who has made all the mistakes that can be made in a very narrow field.", by: "Niels Bohr" },
  { text: "The capacity to learn is a gift; the ability to learn is a skill; the willingness to learn is a choice.", by: "Brian Herbert" },
  { text: "Attention is the beginning of devotion.", by: "Mary Oliver" },
  { text: "Pay attention. Be astonished. Tell about it.", by: "Mary Oliver" },
  { text: "Knowledge itself is power.", by: "Francis Bacon" },
  { text: "Education is the most powerful weapon we can use to change the world.", by: "Nelson Mandela" },
  { text: "Education is our passport to the future, for tomorrow belongs to the people who prepare for it today.", by: "Malcolm X" },
  { text: "The function of education is to teach one to think intensively and to think critically.", by: "Martin Luther King Jr." },
  { text: "One child, one teacher, one book, one pen can change the world.", by: "Malala Yousafzai" },
  { text: "To know what you know and what you do not know, that is true knowledge.", by: "Confucius" },
  { text: "Learning without thought is labor lost; thought without learning is perilous.", by: "Confucius" },
  { text: "Learning is not attained by chance, it must be sought for with ardor and attended to with diligence.", by: "Abigail Adams" },
  { text: "Everyone you will ever meet knows something you don't.", by: "Bill Nye" },
  { text: "I am learning all the time. The tombstone will be my diploma.", by: "Eartha Kitt" },
  { text: "Knowledge is love and light and vision.", by: "Helen Keller" },
  { text: "Curiosity is the wick in the candle of learning.", by: "William Arthur Ward" },
  { text: "The world is full of magic things, patiently waiting for our senses to grow sharper.", by: "Eden Phillpotts" },
  { text: "Remember to look up at the stars and not down at your feet.", by: "Stephen Hawking" },
  { text: "However difficult life may seem, there is always something you can do and succeed at.", by: "Stephen Hawking" },
  { text: "Do the best you can until you know better. Then when you know better, do better.", by: "Maya Angelou" },
  { text: "We don't make mistakes, just happy little accidents.", by: "Bob Ross" },
  { text: "Discovering the truth about ourselves is a lifetime's work, but it's worth the effort.", by: "Fred Rogers" },
  // Rest
  { text: "Rest is not idleness.", by: "John Lubbock" },
  { text: "Almost everything will work again if you unplug it for a few minutes, including you.", by: "Anne Lamott" },
  { text: "Take rest; a field that has rested gives a bountiful crop.", by: "Ovid" },
  { text: "Sometimes the most important thing in a whole day is the rest we take between two deep breaths.", by: "Etty Hillesum" },
  { text: "A good laugh and a long sleep are the best cures in the doctor's book.", by: "Irish proverb" },
  { text: "Rest and self-care are so important. When you take time to replenish your spirit, it allows you to serve others from the overflow.", by: "Eleanor Brownn" },
  { text: "Sleep is the golden chain that ties health and our bodies together.", by: "Thomas Dekker" },
  { text: "Caring for myself is not self-indulgence, it is self-preservation.", by: "Audre Lorde" },
  { text: "Adopt the pace of nature: her secret is patience.", by: "Ralph Waldo Emerson" },
  { text: "Finish each day and be done with it. You have done what you could.", by: "Ralph Waldo Emerson" },
  { text: "How we spend our days is, of course, how we spend our lives.", by: "Annie Dillard" },
  { text: "Very little is needed to make a happy life.", by: "Marcus Aurelius" },
  { text: "We suffer more often in imagination than in reality.", by: "Seneca" },
  { text: "Smile, breathe and go slowly.", by: "Thich Nhat Hanh" },
  { text: "Breathing in, I calm body and mind. Breathing out, I smile.", by: "Thich Nhat Hanh" },
  { text: "For fast-acting relief, try slowing down.", by: "Lily Tomlin" },
  { text: "Take care of your body. It's the only place you have to live.", by: "Jim Rohn" },
  { text: "Talk to yourself like you would to someone you love.", by: "Brené Brown" },
  { text: "Imperfections are not inadequacies; they are reminders that we're all in this together.", by: "Brené Brown" },
  { text: "Hope is the thing with feathers that perches in the soul.", by: "Emily Dickinson" },
  { text: "Tell me, what is it you plan to do with your one wild and precious life?", by: "Mary Oliver" },
  { text: "I can be changed by what happens to me. But I refuse to be reduced by it.", by: "Maya Angelou" },
  { text: "We must accept finite disappointment, but never lose infinite hope.", by: "Martin Luther King Jr." },
  { text: "Hope is being able to see that there is light despite all of the darkness.", by: "Desmond Tutu" },
  { text: "Some people grumble that roses have thorns; I am grateful that thorns have roses.", by: "Alphonse Karr" },
  { text: "Today you are You, that is truer than true. There is no one alive who is Youer than You.", by: "Dr. Seuss" },
  // Kindness
  { text: "No act of kindness, no matter how small, is ever wasted.", by: "Aesop" },
  { text: "Wherever there is a human being, there is an opportunity for a kindness.", by: "Seneca" },
  { text: "Try to be a rainbow in someone's cloud.", by: "Maya Angelou" },
  { text: "Three things in human life are important: the first is to be kind; the second is to be kind; and the third is to be kind.", by: "Henry James" },
  { text: "When I was a boy and I would see scary things in the news, my mother would say to me, “Look for the helpers.”", by: "Fred Rogers" },
  { text: "Anyone who does anything to help a child in his life is a hero to me.", by: "Fred Rogers" },
  { text: "Life's most persistent and urgent question is, “What are you doing for others?”", by: "Martin Luther King Jr." },
  { text: "What do we live for, if it is not to make life less difficult for each other?", by: "George Eliot" },
  { text: "No one has ever become poor by giving.", by: "Anne Frank" },
  { text: "How wonderful it is that nobody need wait a single moment before starting to improve the world.", by: "Anne Frank" },
  { text: "Whoever is happy will make others happy too.", by: "Anne Frank" },
  { text: "We rise by lifting others.", by: "Robert G. Ingersoll" },
  { text: "Kindness is the sunshine in which virtue grows.", by: "Robert G. Ingersoll" },
  { text: "Alone we can do so little; together we can do so much.", by: "Helen Keller" },
  { text: "No one is useless in this world who lightens the burdens of another.", by: "Charles Dickens" },
  { text: "Kindness is in our power, even when fondness is not.", by: "Samuel Johnson" },
  { text: "What you do makes a difference, and you have to decide what kind of difference you want to make.", by: "Jane Goodall" },
  { text: "Only if we understand, will we care. Only if we care, will we help.", by: "Jane Goodall" },
  { text: "Do your little bit of good where you are; it's those little bits of good put together that overwhelm the world.", by: "Desmond Tutu" },
  { text: "Feeling gratitude and not expressing it is like wrapping a present and not giving it.", by: "William Arthur Ward" },
  { text: "Learn to be quiet enough to hear the genuine within yourself so that you can hear it in others.", by: "Marian Wright Edelman" },
  { text: "A person's a person, no matter how small.", by: "Dr. Seuss" },
  { text: "Unless someone like you cares a whole awful lot, nothing is going to get better. It's not.", by: "Dr. Seuss" },
];

/** Days since 1970-01-01 for a YYYY-MM-DD date (the student's own day). */
function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86_400_000);
}

/** A stride coprime with the list length walks every quote once before any
 * repeats, and keeps neighbours (often the same author) apart. */
function stride(n: number): number {
  for (const s of [37, 41, 43, 47, 53]) {
    let a = s, b = n;
    while (b) [a, b] = [b, a % b];
    if (a === 1) return s;
  }
  return 1;
}

/** Today's quote: new each day by date, the same for everyone on that date. */
export function quoteFor(day: string): Quote {
  const n = QUOTES.length;
  const i = (((dayNumber(day) * stride(n)) % n) + n) % n;
  return QUOTES[i];
}
