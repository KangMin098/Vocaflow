// scripts/segment/act7/v1/draft.mjs — 7막 V1 쓰기 갈래 원고(시리즈 3 × 10편). 측정은 measure.mjs.
// 2차(2026-12-05): 독립 검수 review.json 의 FAIL·WARN·칸 사이 겹침 제안 반영(이름·설정 교체).
// 이름(Nina·Pip·Ben·Lulu)은 사전에 없어 strict 에서 모르는 낱말로 세므로 편마다 몇 번만 쓴다.
export const series = {
  'v1-nina-pip': 'Nina and Pip',
  'v1-lulu-class': 'Lulu in Our Class',
  'v1-lake-boat': "Grandmother's Boat",
}

const S = (series, episode, title, body) => ({ series, episode, title, body: body.trim().replace(/\n\s+/g, '\n'), review_applied: true })

export const drafts = [
  // ── Nina and Pip: a girl, her little dog and a black cat on her street ──
  S('v1-nina-pip', 1, 'A Box at the Door', `
    One morning, there is a big box at our door.
    The box moves. Then something in it says, "Yip!"
    I look at Mom. Mom says, "Open it, Nina."
    I open the box very slowly.
    A little brown dog looks up at me.
    He has big brown eyes and a black nose.
    He jumps out and runs around my legs.
    "He is yours," says Mom.
    I hold him in my arms. He is warm.
    He puts his head on my hand.
    "I will call you Pip," I say.`),
  S('v1-nina-pip', 2, "Dad's Sock", `
    My little dog likes to take things.
    This morning, Dad cannot find his blue sock.
    He looks under his bed. It is not there.
    He looks in the kitchen. It is not there.
    "Where is it?" he asks.
    I look at my dog. My dog looks at me.
    Then I go to the dog bed and look under it.
    There it is, and two more of Dad's, a black one and a white one!
    Dad laughs. "So this is where they all go."
    He takes them back.
    My little dog goes to sleep with his head on his ball.`),
  S('v1-nina-pip', 3, 'The First Walk', `
    Today Pip is old enough to go for a walk.
    Dad gives me a long blue lead.
    We walk down our street together.
    My dog wants to look at everything.
    He stops at a tree, a car, and a big box.
    Then he sees a black cat on a wall.
    The dog stops. The cat stops.
    They look at each other for a long time.
    Then the cat jumps down and runs away.
    My dog sits down on the street. He does not want to walk now.
    Dad laughs. "Maybe he is tired," he says.
    I carry Pip home in my arms.`),
  S('v1-nina-pip', 4, 'The Cat on the Wall', `
    The black cat is on the wall again today.
    She has green eyes.
    My dog sees her and does not move.
    "Hello," I say to the cat.
    The cat does not move.
    I put some water in a little bowl near the wall.
    Then Pip and I sit under the tree and wait.
    After a long time, the cat comes down.
    She drinks the water. My dog wants to run to her, but I hold him.
    The cat looks at us. Then she goes back up the wall.
    "Tomorrow," I say to Pip. "Maybe she will play tomorrow."`),
  S('v1-nina-pip', 5, 'Out in the Rain', `
    In the afternoon, it starts to rain.
    It rains and rains, and the street is all water.
    My dog does not like the rain.
    He stands at the door and looks out.
    Then he sees the black cat under a car.
    She is cold and she does not move.
    Pip runs out into the rain!
    "Come back!" I call.
    Mom and I put on our coats and run after him.
    He stops near the car and waits.
    The cat comes out and walks with him to our door.
    Now two animals sit in my kitchen, and there is water on the floor.
    Mom gives them a big towel.`),
  S('v1-nina-pip', 6, 'Two Friends', `
    The black cat stays with us all night.
    In the morning, she is sleeping next to my dog in his bed.
    He does not move. He does not want to wake her up.
    "She is his friend now," says Dad.
    After we eat, the cat goes back to her wall.
    But in the afternoon, she comes to our garden.
    Pip runs round and round the tree, and the cat watches him.
    Then she runs too!
    They play in the garden until dinner.
    I give the cat a name. I call her Night, because she is black like the night.`),
  S('v1-nina-pip', 7, 'Where Is Pip?', `
    This evening, my dog is not in his bed.
    He is not in the kitchen or in the garden.
    I call his name again and again.
    He does not come.
    I run out to the street. Night is on her wall.
    She looks at me. Then she jumps down and walks away.
    Dad and I go after her.
    She walks down the street to an old house.
    Behind the house, there is a big old tree.
    And there is my dog, with his nose in a hole under the tree!
    He is very dirty, but he looks up at me and jumps.`),
  S('v1-nina-pip', 8, 'Who Lives Under the Tree?', `
    My dog does not want to come home.
    He looks under the tree and does not move.
    I sit down and look too.
    The sun is going down, and it is dark under there. Then I see two little eyes.
    Something is moving!
    A small brown animal puts its head out.
    It is a mother hedgehog!
    Then two very small ones come out after her.
    My dog wants to play, but they go back in.
    "Come on, Pip," I say. "This is their home."
    We walk back slowly. Night walks with us.`),
  S('v1-nina-pip', 9, 'Washing Pip', `
    My dog is very dirty after his visit to the tree.
    His brown coat is black now.
    "Time to wash," says Mom.
    He hears the word "wash" and runs under the table.
    Mom fills the bath with warm water.
    I sit on the floor and wait.
    I put his ball in the water.
    He looks at the ball. He looks at me.
    Then he jumps in!
    The water goes on the floor, on Mom, and on me.
    We are all laughing.
    Night watches from the window. She is the only clean one.`),
  S('v1-nina-pip', 10, 'Our Street Party', `
    Today there is a party on our street.
    Everyone brings food to a long table.
    Mom makes a big cake.
    Pip has a little red hat on. Night sits on her wall and watches.
    The old man from the old house comes too.
    "Your dog found the animals under my tree," he says.
    "Yes," I say. "Are they OK?"
    He smiles. "They are big now. Come and look."
    In the evening, we walk to his garden.
    A mother hedgehog and her two young ones are walking in the grass.
    My dog sits down. He does not run. He just watches them.`),

  // ── Lulu in Our Class: a class rabbit and two school friends, Ben and me ──
  S('v1-lulu-class', 1, 'A New Friend in Class', `
    One morning, our teacher comes into class with a box.
    "We have a new friend," she says.
    She opens the box. Inside, there is a white rabbit.
    Everyone stands up to look.
    The rabbit has red eyes and long white ears.
    She looks at us, and we look at her.
    "What is her name?" asks my friend Ben.
    "She does not have a name yet," says our teacher.
    "You can give her a name."
    We all think and think.
    "Lulu!" says a girl at the back. Everyone likes it.
    The rabbit eats some green grass. I think she likes her name too.`),
  S('v1-lulu-class', 2, 'Food for Lulu', `
    Every day, two children give our rabbit her food.
    Today it is Ben and me.
    We get to school early.
    Our class is very quiet.
    The rabbit stands up and looks at us.
    I give her some water. My friend gives her a piece of apple.
    She eats it very fast.
    Then he gives her another one.
    "Not too many," I say. "She will be sick."
    He puts the apples back in his bag.
    The rabbit looks at the bag. Then she looks at him.
    Ben laughs and gives her one more, a very small one.`),
  S('v1-lulu-class', 3, 'The Open Door', `
    After lunch, we come back to our class.
    Ben runs to look at our rabbit, but he stops.
    "Her door is open!" he says.
    She is not in her box!
    Everyone looks under the tables and chairs.
    We look behind the books. We look in the bags.
    No one can find her.
    Then I see something move under the teacher's desk.
    I look down very slowly.
    Lulu is there, sitting on some paper.
    She is eating the teacher's pencils!
    Our teacher laughs. "Now I know where my pencils go."`),
  S('v1-lulu-class', 4, 'A House for Lulu', `
    "Our rabbit needs a better house," says our teacher.
    "Can you make one?"
    Ben and I want to try.
    We find a big box and some old wood.
    He draws a door. I cut a window.
    We put paper on the floor of the house.
    Then we paint the outside blue, with a yellow sun on top.
    There is paint on our hands and on our arms.
    In the afternoon, we put the rabbit in her new house.
    She looks around. She looks out of the window.
    Then she goes to sleep in the house.`),
  S('v1-lulu-class', 5, 'Lulu Comes Home with Me', `
    At the end of the week, our teacher asks, "Who can take Lulu home for two days?"
    I put my hand up very fast.
    My mom comes to school in the car.
    I hold the box on my legs all the way home.
    At home, my little sister wants to hold the rabbit.
    "Be careful," I say. "Hold her with two hands."
    My sister sits on the floor. The rabbit sits on her legs.
    The rabbit does not move. My sister does not move.
    They both look very happy.
    At night, our rabbit sleeps in her house next to my bed.`),
  S('v1-lulu-class', 6, 'In the Garden', `
    The next morning, the sun is warm.
    I take our rabbit out into the garden.
    Ben comes to play too.
    We put her on the green grass.
    At first, she does not move.
    Then she jumps. She jumps again, very high!
    She runs round and round us.
    We laugh and laugh.
    Then she finds my mom's flowers.
    She starts to eat a red one.
    "Oh no!" says Ben.
    We pick her up quickly. Mom looks at her flowers and says nothing.`),
  S('v1-lulu-class', 7, 'Is Lulu Sick?', `
    The next week, our rabbit does not want to eat.
    She sits in her house and does not come out.
    Ben looks at me. "Is she sick?" he asks.
    Our teacher calls an animal doctor.
    After school, the doctor comes to our class.
    She looks at the rabbit's eyes and her mouth.
    She looks at her body.
    Then she smiles.
    "She is not sick," she says. "She is going to have babies.
    The babies were in her when she came to you."
    Ben opens his mouth, but no words come out.
    Then everyone in the class starts to talk at once.`),
  S('v1-lulu-class', 8, 'Five Little Rabbits', `
    One morning, Ben and I get to school early again.
    We go to the rabbit house with her food.
    But she is not the only one in the house.
    There are five very small rabbits next to her!
    They have no hair, and their eyes are closed.
    Each one is as small as an egg.
    "Look," my friend says.
    We do not touch them. We just watch.
    Lulu looks at us, and then she looks at her babies.
    When the other children come in, we say, "Be quiet!"
    The whole class is quiet all morning.`),
  S('v1-lulu-class', 9, 'Names for the Babies', `
    The baby rabbits grow fast.
    After two weeks, their eyes are open, and they have hair.
    Two are white, like their mother. Two are black. One is brown.
    "They need names," says our teacher.
    Everyone writes a name on paper.
    We put the papers in a hat.
    Ben takes out the first one. "Milk!" he reads.
    The next names are Bread, Cake, and Apple.
    The last baby is the smallest one. She is white with one black foot.
    I take out the last paper. It says "Little Foot."
    Everyone laughs. It is a good name.`),
  S('v1-lulu-class', 10, 'Goodbye, Little Ones', `
    The baby rabbits are big now.
    They cannot all live in our class.
    Our teacher finds good homes for four of them.
    On the last day of school, their new families come.
    A girl takes Milk. A boy takes Bread and Cake.
    An old woman takes Apple in a little box.
    Ben and I watch them go. We do not talk.
    Then our teacher looks at us.
    "Little Foot can stay here with Lulu," she says.
    "Can you two take care of them next year too?"
    We look at each other.
    "Yes!" we say together.`),

  // ── Grandmother's Boat: a boy's summer on his grandmother's boat house on a lake ──
  S('v1-lake-boat', 1, 'A House on the Water', `
    In the summer, I go to my grandmother's house.
    Her house is not on a street. It is a boat on a lake!
    It is a long drive from the city.
    At last, the car stops near the water.
    Grandmother is on the boat in her big hat.
    "There is my boy!" she says.
    I walk onto the boat. It moves a little under my feet.
    Inside, there is a kitchen, a table, and a small bed for me.
    From my window, I can see only water and trees.
    That night, the water sings me to sleep.`),
  S('v1-lake-boat', 2, 'Morning Ducks', `
    The next morning, I hear ducks at the window.
    I look out. There are ten ducks next to the boat!
    Grandmother comes out with some corn.
    "They come every morning," she says. "They know me."
    She gives me some corn, and I put it on the water.
    The ducks eat it very fast.
    One big brown duck comes very near and looks at me.
    Then she puts her head under the water.
    When she comes up, she looks at me again.
    I think she wants more corn.`),
  S('v1-lake-boat', 3, 'The Little Duck', `
    In the afternoon, I see a very small duck near the boat.
    It is yellow and brown.
    It is all by itself. There is no mother with it.
    It goes round and round and says, "Peep, peep!"
    "Where is its family?" I ask.
    Grandmother looks at the water. "I do not know," she says.
    The little duck comes near the boat.
    I put some corn on the water. It eats it all.
    Then it sits next to the boat and does not go away.
    "Can it stay?" I ask.
    Grandmother smiles. "We can try."
    I call it Corn, because it loves corn.`),
  S('v1-lake-boat', 4, 'Where Is Corn?', `
    Every morning, Corn is next to the boat.
    But today, I cannot see the little duck.
    I look on the left of the boat. I look on the right.
    "Corn!" I call. No little duck comes.
    We put on our life jackets and get in her small boat.
    We go slowly along the side of the lake.
    Then I hear it. "Peep, peep!"
    Corn is near some long grass.
    And next to Corn, there is a mother duck with four little ones!
    Corn swims to them, and they all swim away together.
    "Corn has a family now," says Grandmother.`),
  S('v1-lake-boat', 5, 'Fish for Dinner', `
    Today, Grandmother and I go fishing in the small boat.
    First, we put on our life jackets.
    She has two long sticks with string.
    We sit in the boat and wait.
    The lake is quiet. The sun is warm.
    A bird flies over the water.
    I wait and wait, but nothing happens.
    Then my stick moves!
    "Pull it up slowly," says Grandmother.
    I pull and pull. A big fish comes out of the water.
    It jumps in the boat, and I fall down.
    Grandmother laughs and takes the fish.
    "We can cook it for dinner tonight," she says.`),
  S('v1-lake-boat', 6, 'The Night of the Wind', `
    In the evening, the sky turns black.
    The wind is very strong.
    Then the rain comes, and the lights go out.
    Grandmother finds a little light.
    We sit at the kitchen table.
    The boat moves up and down, up and down.
    Outside, the wind is very loud.
    "Is Corn OK?" I ask.
    Grandmother takes her coat. "Let's go and look."
    We look out of the door into the rain.
    Near the long grass, the ducks are all close together.
    Corn is in the middle with its new family.`),
  S('v1-lake-boat', 7, 'The Tree After the Wind', `
    In the morning, the sky is blue again.
    But a big tree near the water is on the ground.
    Its branches are in the lake.
    "That tree is older than me," says Grandmother.
    She looks sad.
    We take the small boat to the tree.
    Then I see something in the water.
    It is a small nest with two blue eggs.
    The eggs are OK!
    Grandmother puts the nest in a box with some grass.
    "We need to keep them warm," she says.`),
  S('v1-lake-boat', 8, 'Two Small Birds', `
    We keep the box in the kitchen, in a warm corner.
    Every morning, I look at the eggs.
    Nothing happens for three days.
    On the fourth day, I see one egg move.
    Then it opens a little.
    I call Grandmother, and we watch together.
    Slowly, a very small bird comes out. It has no feathers at all.
    It opens its mouth again and again.
    "It wants food," says Grandmother.
    In the afternoon, the second bird comes out too.
    We give the birds food with a little stick.`),
  S('v1-lake-boat', 9, 'First Time in the Sky', `
    The two birds grow fast.
    They are brown, with red on the front.
    Every day, they jump out of the box and walk on the table.
    One morning, Grandmother opens the kitchen window.
    The first bird looks out. It moves its wings.
    Then it flies to a tree near the water!
    The second bird waits. It does not want to go.
    I put my hand near it, and it jumps on.
    I carry it to the window.
    It looks at me. Then it flies away to the tree too.
    Then they both fly up into the sky.`),
  S('v1-lake-boat', 10, 'The Last Day', `
    Today is my last day on the boat.
    In the morning, I give the ducks their corn one more time.
    A mother duck comes with her little ones.
    One of them is a little bigger, and it comes very near.
    "Peep!" it says. It is Corn!
    Then two brown birds sit in a tree near the boat.
    They have red on the front. I think I know them.
    In the afternoon, Mom and Dad come in the car.
    Grandmother gives me a little box. Inside, there is the nest.
    "Come back next summer," she says.
    I look back from the car window. The ducks are still next to the boat.`),
  // 2026-12-05 추가 편(O5 보류로 30편 미달)
  S('v1-nina-pip', 11, "Snow on Our Street", `
One morning, I look out of my window.
Everything is white! The street, the trees and the cars are all white.
"Snow!" I say.
I put on my coat and my hat. My dog runs to the door.
Outside, the snow is cold and soft.
My dog jumps in it. Then he cannot find his feet!
He puts his nose in the snow and runs and runs.
Night sits on her wall. She does not like the snow.
She looks at us, and then she goes back in.
Dad and I make a big snowman.
My dog sits next to it like a friend.`),
  // 2026-12-05 추가 편(O5 보류로 30편 미달)
  S('v1-nina-pip', 12, "The Lost Ball", `
My dog has one ball. It is red, and he loves it.
Today, we play with it in the park.
I throw the ball far. My dog runs after it.
But the ball goes into the water!
My dog stops. He looks at the water. He looks at me.
He does not like water.
A big black dog comes. It jumps into the water.
It swims to the ball and brings it back.
The big dog puts the ball down in front of my dog.
My dog looks at the big dog for a long time.
Then he takes his ball and gives it a little push back.
Now they play together.`),
  // 2026-12-05 추가 편(O5 보류로 30편 미달)
  S('v1-nina-pip', 13, "Happy Birthday, Pip", `
Today my dog is one year old.
One year ago, he came to our door in a box.
Mom makes a small cake for him. It has meat in it, not sugar.
Dad puts a little hat on his head.
We call the old man from the old house. He brings an old toy bird.
Night comes down from her wall. She sits under the table.
"Happy birthday!" we all say.
My dog eats his cake very fast.
Then he takes the toy bird to his bed.
Night goes to the dog bed too.
They sleep together all afternoon.`),
  // 2026-12-05 추가 편(O5 보류로 30편 미달)
  S('v1-lulu-class', 11, "Back to School", `
Summer is over, and school starts again.
Ben and I run to our class first.
Lulu and Little Foot are in their house by the window.
Little Foot is big now. She is as big as her mother!
But she still has one black foot.
"Do you remember us?" Ben asks.
Little Foot comes to the door of the house.
She smells my hand. Then she smells Ben's hand.
Our teacher comes in and smiles.
"There are new children in class this year," she says.
"Can you show them how to take care of the rabbits?"
Ben and I look at each other. "Yes!"`),
  // 2026-12-05 추가 편(O5 보류로 30편 미달)
  S('v1-lulu-class', 12, "A New Boy", `
There is a new boy in our class. His name is Sam.
He does not talk much. He sits by the window and looks out.
At lunch, he eats alone.
One day, I see him at the rabbit house.
He is looking at Little Foot. Little Foot is looking at him.
"Do you want to give her some food?" I ask.
Sam looks at me. Then he says, "Yes."
I give him a green leaf. He holds it out very slowly.
Little Foot comes and eats it from his hand.
Sam smiles for the first time.
After that, he comes to the rabbit house every day.`),
  // 2026-12-05 추가 편(O5 보류로 30편 미달)
  S('v1-lulu-class', 13, "Three Friends", `
Now there are three of us. Ben, Sam and I take care of the rabbits.
Ben gives them food in the morning.
Sam gives them water at lunch.
I clean their house after school.
One day, Sam brings a picture to class.
It is a picture of Lulu and Little Foot. It is very good.
"Can we put it on the wall?" asks our teacher.
Sam's face goes red, but he says yes.
Now the picture is on the wall next to the rabbit house.
Every morning, Lulu and Little Foot look out at it.
I think they like it too.`),
]
