// scripts/segment/act7/v1/draft.mjs — 7막 V1 쓰기 갈래 원고(시리즈 3 × 10편). 측정은 measure.mjs.
export const series = {
  'v1-rose-happy': 'Rose and Happy',
  'v1-snow-class': 'Snow in Our Class',
  'v1-grandmother-farm': "Grandmother's Farm",
}

const S = (series, episode, title, body) => ({ series, episode, title, body: body.trim().replace(/\n\s+/g, '\n') })

export const drafts = [
  // ── Rose and Happy: a girl, her new little dog and a black cat on her street ──
  S('v1-rose-happy', 1, 'A Box at the Door', `
    One morning, there is a big box at our door.
    The box moves. Then something in it says, "Yip!"
    I look at Mom. Mom says, "Open it, Rose."
    I open the box very slowly.
    A little brown dog looks up at me.
    He has one white foot and big brown eyes.
    He jumps out and runs around my legs.
    "He is yours," says Mom.
    I hold him in my arms. He is warm.
    He moves his head on my hand and looks so happy.
    "I will call you Happy," I say.`),
  S('v1-rose-happy', 2, 'Happy and My Shoe', `
    Happy is a good dog, but he likes to eat everything.
    Today I cannot find my red shoe.
    I look under my bed. It is not there.
    I look in the kitchen. It is not there.
    Then I look out of the window.
    Happy is in the garden, under the tree.
    My red shoe is in his mouth!
    "Happy, no!" I say.
    He puts the shoe down and looks at me with his big eyes.
    I cannot be angry with him for long.
    I give him a ball. "Play with this, not with my shoes."`),
  S('v1-rose-happy', 3, 'The First Walk', `
    Today Happy is old enough to go for a walk.
    Dad gives me a long blue lead.
    We walk down our street together.
    Happy wants to look at everything.
    He stops at a tree, a car, and a big box.
    Then he sees a black cat on a wall.
    Happy stops. The cat stops.
    They look at each other for a long time.
    Then the cat jumps down and runs away.
    Happy sits down on the street. He does not want to walk now.
    Dad laughs. "Maybe he is tired," he says.
    I carry Happy home in my arms.`),
  S('v1-rose-happy', 4, 'The Cat on the Wall', `
    The black cat is on the wall again today.
    She has green eyes and one white foot.
    Happy sees her and does not move.
    "Hello," I say to the cat.
    The cat does not move.
    I put some milk in a little box near the wall.
    Then Happy and I sit under the tree and wait.
    After a long time, the cat comes down.
    She drinks the milk. Happy wants to run to her, but I hold him.
    The cat looks at us. Then she goes back up the wall.
    "Tomorrow," I say to Happy. "Maybe she will play tomorrow."`),
  S('v1-rose-happy', 5, 'Happy in the Rain', `
    In the afternoon, it starts to rain.
    It rains and rains, and the street is all water.
    Happy does not like the rain.
    He stands at the door and looks out.
    Then he sees the black cat under a car.
    She is cold, and her coat is full of water.
    Happy runs out into the rain!
    "Happy, come back!" I call.
    I put on my coat and run after him.
    Happy stops near the car and waits.
    The cat comes out and walks with him to our door.
    Now two animals sit in my kitchen, and the floor is all water.
    Mom gives them a big towel.`),
  S('v1-rose-happy', 6, 'Two Friends', `
    The black cat stays with us all night.
    In the morning, she is sleeping next to Happy in his bed.
    Happy does not move. He does not want to stop her sleep.
    "She is his friend now," says Dad.
    After we eat, the cat goes back to her wall.
    But in the afternoon, she comes to our garden.
    Happy runs round and round the tree, and the cat watches him.
    Then she runs too!
    They play in the garden until dinner.
    I give the cat a name. I call her Night, because she is black like the night.`),
  S('v1-rose-happy', 7, 'Where Is Happy?', `
    This morning, Happy is not in his bed.
    He is not in the kitchen or in the garden.
    I call his name again and again.
    He does not come.
    I run out to the street. Night is on her wall.
    She looks at me. Then she jumps down and walks away.
    I go after her.
    She walks down the street to an old house.
    Behind the house, there is a big old tree.
    And there is Happy, with his head under the tree!
    He is very dirty, but he is happy.`),
  S('v1-rose-happy', 8, 'Who Lives Under the Tree?', `
    Happy does not want to come home.
    He looks under the tree and says, "Yip, yip!"
    I sit down and look too.
    It is dark under there. Then I see two little eyes.
    Something is moving!
    A small brown rabbit puts its head out.
    Then another one, and another one.
    There are three baby rabbits under the tree!
    Happy wants to play, but the rabbits run back in.
    "Come on, Happy," I say. "This is their home."
    We walk back slowly. Night walks with us.`),
  S('v1-rose-happy', 9, 'Washing Happy', `
    Happy is very dirty after his visit to the rabbits.
    His white foot is brown now.
    "Time to wash," says Mom.
    Happy hears the word "wash" and runs under the table.
    I sit on the floor and wait.
    I put his ball in the warm water.
    Happy looks at the ball. He looks at me.
    Then he jumps in!
    The water goes on the floor, on Mom, and on me.
    We are all laughing.
    Night watches from the window. She is the only clean one.`),
  S('v1-rose-happy', 10, 'Our Street Party', `
    Today there is a party on our street.
    Everyone brings food to a long table.
    Mom makes a big cake.
    Happy has a little red hat on. Night sits on her wall and watches.
    The old man from the old house comes too.
    "Your dog found the rabbits under my tree," he says.
    "Yes," I say. "Are they OK?"
    He smiles. "They are big now. Come and look."
    After the party, we walk to his garden.
    Five rabbits are eating grass in the evening sun.
    Happy sits down. He does not run. He just watches them.`),

  // ── Snow in Our Class: a class rabbit and two school friends, Will and me ──
  S('v1-snow-class', 1, 'A New Friend in Class', `
    One morning, our teacher comes into class with a box.
    "We have a new friend," she says.
    She opens the box. Inside, there is a white rabbit.
    Everyone stands up to look.
    The rabbit has red eyes and long white ears.
    She looks at us, and we look at her.
    "What is her name?" asks my friend Will.
    "She does not have a name yet," says our teacher.
    "You can give her a name."
    Will and I look at her white coat.
    "Snow!" we say together.
    The rabbit eats some green grass. I think she likes her name.`),
  S('v1-snow-class', 2, 'Food for Snow', `
    Every day, two children give Snow her food.
    Today it is Will and me.
    We get to school early.
    Our class is very quiet.
    Snow stands up and looks at us.
    I give her some water. Will gives her an apple.
    She eats the apple very fast.
    Then Will gives her another one.
    "Not too many," I say. "She will be sick."
    Will puts the apples back in his bag.
    Snow looks at the bag. Then she looks at Will.
    Will laughs and gives her one more, a very small one.`),
  S('v1-snow-class', 3, 'The Open Door', `
    After lunch, we come back to our class.
    Will runs to look at Snow, but he stops.
    "Her door is open!" he says.
    Snow is not in her box!
    Everyone looks under the tables and chairs.
    We look behind the books. We look in the bags.
    No one can find her.
    Then I see something move under the teacher's desk.
    I look down very slowly.
    Snow is there, sitting on some paper.
    She is eating the teacher's pencils!
    Our teacher laughs. "Now I know where my pencils go."`),
  S('v1-snow-class', 4, 'A House for Snow', `
    "Snow needs a better house," says our teacher.
    "Can you make one?"
    Will and I want to try.
    We find a big box and some old wood.
    Will draws a door. I cut a window.
    We put paper on the floor of the house.
    Then we paint it blue, with a yellow sun on top.
    There is paint on our hands and on our arms.
    In the afternoon, we put Snow in her new house.
    She looks around. She looks out of the window.
    Then she goes to sleep in the house.`),
  S('v1-snow-class', 5, 'Snow Comes Home with Me', `
    At the end of the week, our teacher asks, "Who can take Snow home for two days?"
    I put my hand up very fast.
    My mom comes to school in the car.
    I hold the box on my legs all the way home.
    At home, my little sister wants to hold Snow.
    "Be careful," I say. "Hold her with two hands."
    My sister sits on the floor. Snow sits on her legs.
    Snow does not move. My sister does not move.
    They both look very happy.
    At night, Snow sleeps in her house next to my bed.`),
  S('v1-snow-class', 6, 'Snow in the Garden', `
    The next morning, the sun is warm.
    I take Snow out into our garden.
    Will comes to play too.
    We put her on the green grass.
    At first, she does not move.
    Then she jumps. She jumps again, very high!
    She runs round and round us.
    Will and I laugh and laugh.
    Then Snow finds my mom's flowers.
    She starts to eat a red one.
    "Oh no!" says Will.
    We pick her up quickly. Mom looks at her flowers and says nothing.`),
  S('v1-snow-class', 7, 'Is Snow Sick?', `
    The next week, Snow does not want to eat.
    She sits in her house and does not come out.
    Will looks at me. "Is she sick?" he asks.
    Our teacher calls an animal doctor.
    After school, the doctor comes to our class.
    She looks at Snow's eyes and her mouth.
    She looks at her body.
    Then she smiles.
    "She is not sick," she says. "She is going to have babies."
    Will opens his mouth, but no words come out.
    Then everyone in the class starts to talk at once.`),
  S('v1-snow-class', 8, 'Five Little Rabbits', `
    One morning, Will and I get to school early again.
    We go to Snow's house with her food.
    But Snow is not the only one in the house.
    There are five very small rabbits next to her!
    They have no hair, and their eyes are closed.
    They are very, very small.
    "Look," Will says very quietly.
    We do not touch them. We just watch.
    Snow looks at us, and then she looks at her babies.
    When the other children come in, we say, "Be quiet!"
    The whole class is quiet all morning.`),
  S('v1-snow-class', 9, 'Names for the Babies', `
    The baby rabbits grow fast.
    After two weeks, their eyes are open, and they have hair.
    Two are white, like Snow. Two are black. One is brown.
    "They need names," says our teacher.
    Everyone writes a name on paper.
    We put the papers in a hat.
    Will takes out the first one. "Milk!" he reads.
    The next names are Bread, Corn, and Apple.
    The last baby is the smallest one. She is white with one black foot.
    I take out the last paper. It says "Little Foot."
    Everyone laughs. It is a good name.`),
  S('v1-snow-class', 10, 'Goodbye, Little Ones', `
    The baby rabbits are big now.
    They cannot all live in our class.
    Our teacher finds good homes for four of them.
    On the last day of school, their new families come.
    A girl takes Milk. A boy takes Bread and Corn.
    An old woman takes Apple in a little box.
    Will and I watch them go. We do not talk.
    Then our teacher looks at us.
    "Little Foot can stay here with Snow," she says.
    "Can you two take care of them next year too?"
    Will and I look at each other.
    "Yes!" we say together.`),

  // ── Grandmother's Farm: a boy's summer on his grandmother's farm ──
  S('v1-grandmother-farm', 1, 'The Long Drive', `
    In the summer, I go to my grandmother's farm.
    It is a long drive from the city.
    I look out of the car window.
    First I see big buildings. Then I see green hills.
    Then I see cows, many cows.
    At last, the car stops in front of a red house.
    Grandmother is at the door in her big hat.
    "There is my boy!" she says.
    Her old dog runs to me and jumps up.
    He is old, but he still loves to run.
    The air is warm, and there are flowers everywhere.`),
  S('v1-grandmother-farm', 2, 'Morning Eggs', `
    Grandmother comes to my room very early.
    The sky is still dark.
    "Come on," she says. "The chickens are waiting."
    We walk to the chicken house with a box.
    Inside, it is warm and dark.
    The chickens look at me. One chicken is very big and brown.
    "Be careful with that one," says Grandmother. "She does not like new people."
    I put my hand under a white chicken and find an egg. It is warm!
    Then I try the big brown one. She looks at me with one angry eye.
    I take my hand back fast. Grandmother laughs.`),
  S('v1-grandmother-farm', 3, 'The Little Pig', `
    Grandmother has three pigs.
    One of them is a baby. He is brown and black.
    He runs into everything: the wall, the box, and the old car.
    "He is too small to go out with the others," Grandmother says.
    "Can you give him some milk?"
    She gives me a big bowl of milk.
    The baby pig sees the milk and runs to me.
    He drinks very fast. Milk goes on my legs.
    When the milk is all gone, he looks up at me.
    "He wants more," says Grandmother.
    I call him Bell, because he is small and round.`),
  S('v1-grandmother-farm', 4, 'Bell Runs Away', `
    In the afternoon, I forget to close the door of the pig house.
    Bell runs out and away down the hill.
    "Bell, come back!" I call.
    He does not stop.
    The old dog runs after him, and I run after the dog.
    Bell goes over a small hill and into the trees.
    I cannot see him now.
    Then I hear the dog.
    I find them near the river.
    Bell is standing in the water, and the dog is waiting next to him.
    I carry Bell back. He is dirty, and so am I.
    Grandmother is at the pig house. She does not say a word. She just closes the door.`),
  S('v1-grandmother-farm', 5, 'Fish for Dinner', `
    Today, Grandmother takes me to the river.
    She has two long sticks with string.
    We sit near the water and wait.
    The river is quiet. The sun is warm.
    A bird flies over the water.
    I wait and wait, but nothing happens.
    Then my stick moves!
    "Pull it up slowly," says Grandmother.
    I pull and pull. A big fish comes out of the water.
    It jumps on the grass, and I fall down.
    Grandmother takes the fish and smiles.
    "You can cook dinner tonight," she says.`),
  S('v1-grandmother-farm', 6, 'The Night of the Wind', `
    In the evening, the sky turns black.
    The wind is very strong.
    Then the rain comes, and the lights go out.
    Grandmother finds a little light.
    We sit at the kitchen table with the old dog.
    Outside, the wind is very big. The dog goes under the table.
    "Is Bell OK?" I ask.
    Grandmother takes her coat. "Let us go and look."
    We run to the pig house in the rain.
    The pigs are close together.
    Bell is in the middle, warm and happy.
    He looks at us and closes his eyes.`),
  S('v1-grandmother-farm', 7, 'The Tree After the Wind', `
    In the morning, the sky is blue again.
    But the big tree near the house is on the ground.
    Its arms are all over the garden.
    "This tree is older than me," says Grandmother.
    She looks sad.
    We cut the small parts of the tree and put them together.
    It is hard work. My arms hurt.
    Then I find something on the ground.
    It is a small nest with two blue eggs.
    The eggs are OK!
    Grandmother puts the nest in a box with some grass.
    "We need to keep them warm," she says.`),
  S('v1-grandmother-farm', 8, 'Two Small Birds', `
    We keep the box in the kitchen, near the warm fire.
    Every morning, I look at the eggs.
    Nothing happens for three days.
    On the fourth day, I see one egg move.
    Then it opens a little.
    I call Grandmother, and we watch together.
    Slowly, a very small bird comes out. It has no hair at all.
    It opens its mouth again and again.
    "It wants food," says Grandmother.
    In the afternoon, the second bird comes out too.
    The old dog puts his head on the table. He wants to see.
    We give the birds food with a little stick.`),
  S('v1-grandmother-farm', 9, 'First Time in the Sky', `
    The two birds grow fast.
    They are brown, with yellow on their heads.
    Every day, they jump out of the box and walk on the table.
    One morning, Grandmother opens the kitchen window.
    The first bird looks out. It moves its wings.
    Then it flies to the tree near the door!
    The second bird waits. It does not want to go.
    I put my hand near it, and it jumps on.
    I carry it to the window.
    It looks at me. Then it flies away to the tree too.
    The old dog runs out, and the birds fly up into the sky.`),
  S('v1-grandmother-farm', 10, 'The Last Day', `
    Today is my last day on the farm.
    In the morning, I get the eggs. The big brown chicken does not look angry now.
    I give Bell his milk. He is too big for the bowl now.
    Then I walk to the river with the old dog one more time.
    Two brown birds sit in the tree near the house.
    They have yellow heads. I think I know them.
    In the afternoon, Mom and Dad come in the car.
    Grandmother gives me a little box. Inside, there is a nest.
    "Come back next summer," she says.
    I look back from the car window.
    Bell is at the door of the pig house, watching me go.`),
]
