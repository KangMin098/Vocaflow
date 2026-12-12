// scripts/segment/act7/v0/draft.mjs
//
// 7막 V0 쓰기 갈래 원고 정본 — 이어지는 시리즈 3개 × 10편(한 편 한 장면 · 30~60낱말).
// 낱말은 coverage_kid_core_independent 0층 + 사전 V1 기초. 측정은 measure.mjs(읽기 전용).
export const series = {
  A: 'Sky and Little Dog',
  B: 'Big Pig and Little Duck',
  C: 'Kitty and the Squirrel',
}

const A = [
  ['A New Dog', `Sky has a new dog.
He is little and brown.
He has big eyes and big feet.
"What is your name?" Sky asks.
The little dog jumps up.
He sits on her foot.
"I will call you Little Dog," Sky says.
Little Dog runs around and around.
He likes his name.`],
  ['The Red Shoe', `Little Dog finds a red shoe.
It is Mom's shoe.
He runs out the door with it.
"Stop!" Sky calls.
Little Dog runs into the garden.
He puts the shoe under a tree.
Sky looks and looks.
Then she sees the red shoe in the grass.
Little Dog sits by the tree.
He looks very happy.`],
  ['Rain', `It rains today.
Sky and Little Dog can not go out.
They look out the window.
The rain falls on the street.
Little Dog puts his nose on the window.
Sky draws a sun on paper.
She draws a little brown dog too.
Little Dog looks at the picture.
He sits on it.`],
  ['Bath for Little Dog', `Little Dog is not clean.
He has been in the garden all morning.
Sky gets some warm water.
Little Dog sees the water.
He runs under the bed.
"Come out, please," says Sky.
She shows him a yellow duck toy.
Little Dog comes out.
He gets in the water.
Now Sky has water on her too.`],
  ['The Big Hill', `Sky and Little Dog walk to the big hill.
The grass is long and green.
Little Dog runs to the top first.
Sky comes after him.
They sit at the top together.
They can see the houses and the street.
They can see the school.
Then Little Dog runs down the hill.
Sky runs down too.`],
  ['A Ball in the Tree', `Sky plays ball with Little Dog.
It goes up, up, up.
It does not come down.
The ball is in the tree.
Little Dog jumps and jumps.
He can not get it.
Sky gets a long stick.
She hits the tree with the stick.
Down falls the ball.
Down falls a nest too.
There are no eggs in it.`],
  ['Night Sounds', `It is night.
Sky is in bed.
Little Dog sleeps on the floor.
Then they hear something at the window.
Again and again.
Little Dog gets up.
Sky gets up too.
She opens the window a little.
It is only the wind in the tree.
Little Dog gets into her bed.`],
  ['Snow', `Sky looks out in the morning.
All the street is white.
"Snow!" she says.
She puts on her coat and her hat.
Little Dog runs out first.
He jumps in the snow.
He can not see his feet.
Sky makes a little snow dog.
Little Dog looks at it.
"Woof!" he says to it.`],
  ['Birthday Cake', `Today is Sky's birthday.
Mom makes a big cake.
It is on the table.
Sky and her friends sing a song.
Little Dog sits by the table.
He looks at the cake.
He looks at Sky.
Sky cuts the cake.
She gives a little bit of cake to Little Dog.
He eats it all at once.`],
  ['Where Is Little Dog?', `Sky comes home from school.
"Little Dog!" she calls.
He does not come.
She looks in the garden.
She looks under the bed.
She looks in the box by the door.
No Little Dog.
Then she looks in her room.
Little Dog is in her coat.
He is sleeping.`],
]

const B = [
  ['Two Friends', `There is a farm by the hill.
On the farm live a big pig and a little duck.
Big Pig is pink and round.
Little Duck is yellow and small.
They are friends.
Every morning they walk to the water together.
Little Duck swims.
Big Pig sits by the water.
He likes to watch.`],
  ['A Hot Day', `It is hot on the farm.
Big Pig finds a big tree.
He sits under it.
"Come and sit," he says to Little Duck.
Little Duck sits under the tree.
"It is too hot," she says.
She goes back to the water.
Big Pig goes after her.
He puts his feet in the water.
He is very happy.`],
  ['Corn for Lunch', `The farmer comes out with a bag of corn.
He puts the corn on the ground.
The chickens come.
The cow comes.
Big Pig comes very fast.
Little Duck is last.
There is not much corn now.
Big Pig looks at Little Duck.
He moves some corn to her with his head.
They eat together.`],
  ['The Lost Egg', `Little Duck finds an egg in the grass.
It is white and small.
"Is this your egg?" she asks the cow.
The cow does not know.
She asks the sheep.
The sheep does not know.
Then a chicken runs to them.
"My egg!" says the chicken.
Little Duck gives the egg to the chicken.`],
  ['The Boat', `The farmer's boy has a toy boat.
He puts it on the water.
The wind takes it far out.
The boy is sad.
Little Duck sees the boat.
She swims and swims.
She moves the boat back with her head.
The boy picks it up.
Big Pig and the boy laugh.
Little Duck opens her wings.`],
  ['Big Pig in the Water', `"I want to swim," says Big Pig.
He walks into the water.
The water is up to his legs.
Then it is up to his back.
"Help!" says Big Pig.
Little Duck swims to him.
"Walk back," she says.
"One step, two steps."
Big Pig walks back.
He sits on the grass.
"I like to watch," he says.`],
  ['The Night Sky', `It is night on the farm.
Big Pig can not sleep.
He walks out of his house.
Little Duck is up too.
They sit on the hill together.
The sky is black.
There are many little lights in it.
"One, two, three," says Little Duck.
Big Pig says it too.
Soon they both sleep in the grass.`],
  ['A Hat for the Farmer', `The wind is strong today.
It takes the farmer's hat.
The hat flies over the farm.
It flies over the cow.
It falls in the pig house.
Big Pig finds it.
He puts it on his head.
Little Duck laughs and laughs.
Big Pig walks to the farmer.
The farmer laughs too.
He gives Big Pig an apple.`],
  ['Little Duck Is Sick', `Little Duck does not come to the water today.
Big Pig waits and waits.
He walks to her nest.
Little Duck is in it.
"I am cold," she says.
Big Pig gets some grass.
He puts it all around her.
He sits by the nest all day.
In the morning, she is up.
She goes to the water and swims.`],
  ['Rain on the Farm', `The rain comes in the afternoon.
The cow goes into the house.
The sheep go into the house.
The chickens go into the house.
Little Duck stays in the rain.
She likes the water.
Big Pig stays in the rain too.
He likes the rain on his back.
They play until night.
The farmer looks out and laughs.`],
]

const C = [
  ['The Kitty in the Garden', `A white kitty lives in a little red house.
The house has a big garden.
In the garden there is a big tree.
In the tree there is a squirrel.
Every morning Kitty sits under the tree.
Every morning the squirrel looks down at her.
Kitty wants to play.
The squirrel runs up the tree.`],
  ['Up the Tree', `Kitty wants to see the squirrel.
She jumps on the tree.
She goes up and up.
The squirrel goes up too.
Now Kitty is at the top.
She looks down.
The ground is very far.
"Help!" she says.
The squirrel comes back.
"Come down this way," he says.
Kitty comes down slowly.`],
  ['The Corn', `The squirrel has some corn.
He puts it in the ground.
Kitty watches him.
Then the squirrel runs away.
Kitty looks in the ground.
She finds the corn.
She does not like corn.
She puts it back.
The squirrel comes back.
He looks at the ground.
He looks at Kitty.
Kitty looks at the sky.`],
  ['The Blue Ball', `There is a little blue ball on the floor.
Kitty sees it.
She hits it with her foot.
It goes under the chair.
She runs after it.
It goes out the door.
It goes into the garden.
The squirrel sees the ball.
He takes it up the tree.
Now Kitty sits under the tree and looks up.`],
  ['The Bird Nest', `There is a nest in the tree.
In the nest are three little birds.
They are very small.
Kitty looks up at them.
The squirrel sits by the nest.
"No, Kitty," he says.
Kitty sits down.
She only wants to look.
The mother bird comes with food.
The little birds open their mouths.`],
  ['Kitty and the Water', `The girl in the house gets some water.
She gives water to the flowers.
Kitty sits by the flowers.
The water falls on her head.
Kitty jumps up.
She runs under the table.
Water is all over her.
The squirrel laughs in the tree.
The girl picks Kitty up.
She dries her in the warm sun.`],
  ['The Dog Next Door', `A big black dog lives next door.
He comes into the garden.
He runs at the tree.
The squirrel runs to the top.
Kitty jumps on the wall.
"Woof! Woof!" says the dog.
Then the girl comes out.
"Go home," she says.
The dog goes home.
Kitty and the squirrel look at each other.`],
  ['Leaves', `It is cold now.
The tree has red and yellow leaves.
The leaves fall down, down, down.
Kitty jumps at them.
The squirrel jumps in them.
The girl puts the leaves together.
Kitty and the squirrel jump into them.
The leaves fly up again.
The girl laughs.
She puts them together again.`],
  ['Snow in the Garden', `It snows all night.
In the morning, the garden is white.
Kitty puts one foot in the snow.
It is cold.
She goes back in the house.
The squirrel is in his tree.
He has corn in his house in the tree.
He eats some.
Kitty looks out the window at him.
She eats her food.`],
  ['Friends', `It is spring.
The tree is green again.
Kitty sits under the tree.
The squirrel comes down.
He sits by Kitty in the sun.
Kitty does not jump.
The squirrel does not run.
The birds sing in the tree.
The girl comes out with food for Kitty.
The squirrel gets some corn.
They eat together under the tree.`],
]

export const drafts = [
  ...A.map(([title, body], i) => ({ series: series.A, episode: i + 1, rung: 0, review_applied: true, title, body })),
  ...B.map(([title, body], i) => ({ series: series.B, episode: i + 1, rung: 0, review_applied: true, title, body })),
  ...C.map(([title, body], i) => ({ series: series.C, episode: i + 1, rung: 0, review_applied: true, title, body })),
]
