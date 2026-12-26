/**
 * Catalogue des ingrédients et des produits de la maison.
 * Colonnes : id ; français ; anglais ; allemand ; rayon ; unité ; contenu d'un paquet ; garde (jours) ;
 *            garde au congélateur (0 = ne se congèle pas) ; grammes par pièce (0 si sans objet) ;
 *            FR recherche ; FR doit contenir ; FR exclut ; DE recherche ; DE doit contenir ; DE exclut
 * Les trois colonnes par pays servent aux prix (recherche chez l'enseigne) et à la lecture des tickets.
 * Elles évitent les faux amis : « riz » ramène de la blanquette, « tomates » du pesto.
 * Pour le rayon « maison », garde = durée habituelle avant d'en racheter.
 */
const TABLE = `
lait ; Lait demi-écrémé ; Semi-skimmed milk ; Fettarme Milch ; fresh ; ml ; 1000 ; 90 ; 0 ; 0 ; lait demi-écrémé ; lait.*(demi|1/2) ; lactose|chocolat|poudre|concentr|croissance|coco|corps|vitamin ; fettarme milch ; milch.*(fettarm|1,5)|fettarm.*milch|h-milch ; lactose|laktose|schoko|kokos|butter|reis|kondens
oeuf ; Œufs ; Eggs ; Eier ; fresh ; p ; 12 ; 21 ; 0 ; 60 ; oeufs plein air ; (œ|oe)uf ; shamp|caille|dur|liquide|chocolat|p[âa]tes ; eier freiland ; eier ; nudel|likör|schoko|salat|wachtel|gekocht
fruits ; Fruits rouges surgelés ; Frozen berries ; Beerenmischung (TK) ; frozen ; g ; 450 ; 180 ; 0 ; 0 ; fruits rouges surgelés ; (fruits rouges|framboise|myrtille) ; confiture|yaourt|sirop|jus|th[ée]|biscuit|sorbet|glace|compote ; beerenmischung ; beeren(mi|mix)|himbeer|heidelbeer ; joghurt|saft|konfit|tee|müsli|eis
secs ; Fruits secs mélangés ; Nuts and raisins ; Studentenfutter ; dry ; g ; 200 ; 240 ; 0 ; 0 ; mélange fruits secs ; (m[ée]lange|fruits secs|amande|noix) ; barre|chocolat|biscuit|coco|lait ; studentenfutter ; studentenfutter|nussmix|nusskern ; riegel|schoko|müsli
legumes ; Petits légumes surgelés ; Frozen mixed vegetables ; Gemüsemischung (TK) ; frozen ; g ; 750 ; 240 ; 0 ; 0 ; mélange légumes surgelés ; (l[ée]gumes|jardini[èe]re|mac[ée]doine) ; soupe|bouillon|chips|cube|jus|riz ; gemüsemischung tk ; gem[üu]se.?(mi|mix)|kaisergem|buttergem ; suppe|brühe|chips|saft
petitspois ; Petits pois ; Green peas ; Erbsen ; frozen ; g ; 750 ; 240 ; 0 ; 0 ; petits pois surgelés ; petits pois ; soupe|chips|pur[ée]e ; erbsen tk ; erbsen ; suppe|kicher|snack|wasabi
avocat ; Avocats ; Avocados ; Avocados ; veg ; p ; 1 ; 5 ; 0 ; 200 ; avocat ; avocat ; huile|guacamole|cr[èe]me|shamp ; avocado ; avocado ; öl|guacamole|creme|dip
riz ; Riz long ; Long-grain rice ; Langkornreis ; dry ; g ; 1000 ; 365 ; 0 ; 0 ; riz long ; riz.*(long|basmati|thaï|incoll)|(long|basmati).*riz ; cuisin|lait|micro|express|poulet|l[ée]gumes|galette|cuit|vinaigre ; langkornreis ; (langkorn|basmati|parboiled|jasmin).*reis|reis.*(langkorn|basmati)|basmati ; milch|express|fertig|waffel|curry|essig
rizrond ; Riz à risotto ; Risotto rice ; Risottoreis ; dry ; g ; 500 ; 365 ; 0 ; 0 ; riz arborio ; (arborio|risotto|carnaroli) ; cuisin|sauce|champignon|micro ; risottoreis ; risotto|arborio ; fertig|pilz|sauce
pates ; Pâtes ; Pasta ; Nudeln ; dry ; g ; 500 ; 540 ; 0 ; 0 ; pâtes ; penne|coquillette|torsade|fusilli|farfalle|spaghetti|macaroni|p[âa]tes ; sauce|gluten|fra[iî]che|lentille|(œ|oe)uf|bolo|carbo|jambon|fromage|salade|tomate|tartiner|bris[ée]e|feuillet[ée]e|chocolat|pois chiche ; nudeln ; penne|fusilli|farfalle|spaghetti|makkaroni|spirelli|nudeln ; sauce|soße|gluten|suppe|asia|instant|salat|bolognese|frisch|mie
lasagne ; Feuilles de lasagne ; Lasagne sheets ; Lasagneplatten ; dry ; g ; 500 ; 540 ; 0 ; 0 ; plaques lasagnes ; lasagne ; bolo|surgel|saumon|barquette|cuisin|l[ée]gumes|sauce ; lasagneplatten ; lasagne ; fix|bolognese|tk|fertig|gemüse|lachs
nouilles ; Nouilles chinoises ; Egg noodles ; Mie-Nudeln ; dry ; g ; 250 ; 540 ; 0 ; 0 ; nouilles chinoises ; nouilles ; instantan|poulet|boeuf|cup|saveur|wok ; mie nudeln ; mie|woknudel|asia.*nudel ; instant|cup|huhn|suppe|snack
poulet ; Filet de poulet ; Chicken breast ; Hähnchenbrust ; meat ; g ; 400 ; 3 ; 270 ; 0 ; filet de poulet ; filets? de poulet|poulet.*filet|blancs? de poulet ; r[ôo]ti|nitrite|pan[ée]|marin|tranche|fum[ée]|dor[ée]|cuit|nugget|cordon|bolo|torsade|champignon|cr[èe]me|soupe|chat ; hähnchenbrustfilet ; h[äa]hnchen.*(brust|filet)|brustfilet ; paniert|mariniert|gebraten|aufschnitt|geräuchert|nugget|katze
boeuf ; Bœuf haché ; Minced beef ; Rinderhackfleisch ; meat ; g ; 500 ; 2 ; 120 ; 0 ; viande hachée boeuf ; (hach[ée].*b(œ|oe)uf|b(œ|oe)uf.*hach[ée]|viande hach[ée]e) ; v[ée]g[ée]tal|boulette|farc|porc|parmentier ; rinderhackfleisch ; (rinder.?hack|hackfleisch.*rind|hackfleisch) ; vegan|schwein|frikadelle
steak ; Steaks hachés ; Beef patties ; Hacksteaks ; meat ; p ; 2 ; 3 ; 120 ; 100 ; steak haché ; steaks? hach ; v[ée]g[ée]tal|soja|poulet|poisson ; burger patties rind ; patt(y|ies)|hacksteak|burger.*rind ; vegan|veggie|vegetar|hähnchen
saumon ; Pavés de saumon ; Salmon fillets ; Lachsfilet ; meat ; g ; 250 ; 2 ; 90 ; 0 ; pavé de saumon ; saumon.*pav|pav[ée]s?.*saumon|filets? de saumon ; fum[ée]|rillette|sauce|tarte|quiche|chat|pan[ée] ; lachsfilet ; lachsfilet|lachs.*filet ; geräuchert|räucher|sauce|katze|paniert
poisson ; Filets de poisson blanc ; White fish fillets ; Weißfischfilet ; meat ; g ; 400 ; 2 ; 120 ; 0 ; filet de colin cabillaud ; (colin|cabillaud|merlu|lieu) ; pan[ée]|sauce|brandade|surimi|croquette|bordelaise ; kabeljau seelachs filet ; (kabeljau|seelachs|seehecht).*filet|filet.*(kabeljau|seelachs) ; paniert|sauce|stäbchen|schlemmer
crevettes ; Crevettes décortiquées ; Peeled prawns ; Garnelen ; meat ; g ; 250 ; 2 ; 120 ; 0 ; crevettes décortiquées ; crevette ; chips|sauce|beignet|salade|nem ; garnelen ; garnele|shrimp ; chips|salat|sauce
tomate ; Tomates ; Tomatoes ; Tomaten ; veg ; g ; 1000 ; 7 ; 0 ; 0 ; tomates ; tomates? ; pulpe|pel[ée]|sauce|concass|s[ée]ch|coulis|jus|concentr|ketchup|soupe|farci|p[âa]tes|olive ; tomaten ; tomate|rispentomate ; passiert|gehackt|sauce|soße|getrocknet|mark|saft|ketchup|suppe|geschält|dose
oignon ; Oignons jaunes ; Onions ; Zwiebeln ; veg ; g ; 1000 ; 40 ; 0 ; 0 ; oignons jaunes ; oignon ; [ée]minc|coup[ée]|frit|surgel|soupe|chips|anneau|confit|rouge|vinaigre ; zwiebeln ; zwiebel ; röst|frühling|lauch|ringe|suppe|tk|schmalz|kuchen
ail ; Ail ; Garlic cloves ; Knoblauchzehen ; veg ; p ; 12 ; 60 ; 0 ; 5 ; ail ; \\bail\\b ; fromage|beurre|sauce|croûton|poudre|pain|surgel|saucisson|ours|cro[uû]ton ; knoblauch ; knoblauch ; butter|baguette|sauce|pulver|dip|brot|granulat|salami
carotte ; Carottes ; Carrots ; Karotten ; veg ; g ; 1000 ; 21 ; 0 ; 0 ; carottes ; carotte ; r[âa]p[ée]|jus|pur[ée]e|soupe|surgel|petits pois|rondelle|cake ; möhren ; m[öo]hre|karotte ; saft|püree|suppe|tk|erbsen|geraspelt|salat
pdt ; Pommes de terre ; Potatoes ; Kartoffeln ; veg ; g ; 2500 ; 35 ; 0 ; 0 ; pommes de terre ; pommes? de terre ; frite|chips|pur[ée]e|surgel|saut[ée]|salade|gratin|noisette|cuit|f[ée]cule ; kartoffeln ; kartoffeln|speisekartoffel ; püree|pommes|chips|salat|puffer|tk|klöße|brat|süß|suppe
patatedouce ; Patates douces ; Sweet potatoes ; Süßkartoffeln ; veg ; g ; 1000 ; 21 ; 0 ; 0 ; patate douce ; patates? douces? ; frite|chips|pur[ée]e|surgel ; süßkartoffeln ; s[üu](ß|ss)kartoffel ; pommes|chips|püree
courgette ; Courgettes ; Courgettes ; Zucchini ; veg ; p ; 1 ; 7 ; 0 ; 250 ; courgettes ; courgette ; surgel|soupe|pur[ée]e|grill|po[êe]l[ée]e ; zucchini ; zucchini ; suppe|tk|gegrillt|antipasti
aubergine ; Aubergines ; Aubergines ; Auberginen ; veg ; p ; 1 ; 7 ; 0 ; 300 ; aubergine ; aubergine ; surgel|caviar|grill|sauce|moussaka|parmigiana ; aubergine ; aubergine ; gegrillt|antipasti|dip|sauce
poivron ; Poivrons ; Peppers ; Paprika ; veg ; p ; 3 ; 9 ; 0 ; 170 ; poivrons ; poivron ; surgel|grill|sauce|chips|farci|marin|lani[èe]re|houmous ; paprika rot ; paprika ; pulver|edelsüß|chips|gewürz|antipasti|sauce|gefüllt|wurst|salami
champignon ; Champignons ; Mushrooms ; Champignons ; veg ; g ; 250 ; 5 ; 0 ; 0 ; champignons de paris ; champignon ; bo[îi]te|soupe|sauce|surgel|cr[èe]me|conserve|risotto|pizza|p[âa]t[ée] ; champignons ; champignon ; dose|suppe|sauce|tk|creme|glas|pizza
epinard ; Épinards ; Spinach ; Spinat ; frozen ; g ; 750 ; 240 ; 0 ; 0 ; épinards surgelés ; [ée]pinard ; cr[èe]me|ricotta|quiche|tortell|lasagne|ravioli|pizza ; blattspinat tk ; spinat ; rahm|pizza|lasagne|ravioli|ricotta
concombre ; Concombre ; Cucumber ; Salatgurke ; veg ; p ; 1 ; 7 ; 0 ; 350 ; concombre ; concombre ; tzatziki|cr[èe]me|salade|gel|eau ; salatgurke ; gurke ; gewürz|essig|senf|cornichon|salat fertig|glas
citron ; Citrons ; Lemons ; Zitronen ; veg ; p ; 4 ; 21 ; 0 ; 110 ; citrons ; ^(filet |lot )?.{0,12}citrons? ; jus|tarte|yaourt|sirop|limonade|th[ée]|vert|savon|vaisselle|sorbet|eau ; zitronen ; zitronen?\\b ; saft|tee|kuchen|limo|joghurt|reiniger|spül|eis|melisse
mangue ; Mangue ; Mango ; Mango ; veg ; p ; 1 ; 6 ; 0 ; 350 ; mangue ; mangue ; jus|sorbet|yaourt|s[ée]ch|surgel|nectar|chutney|compote|smoothie ; mango ; mango ; saft|chutney|joghurt|getrocknet|tk|eis|smoothie|lassi
pomme ; Pommes ; Apples ; Äpfel ; veg ; p ; 6 ; 30 ; 0 ; 160 ; pommes golden gala ; pommes? ; terre|jus|compote|tarte|cidre|frite|chausson|beignet|vinaigre|pur[ée]e ; äpfel ; [äa]pfel|apfel ; saft|mus|kuchen|strudel|essig|schorle|kartoffel|mark
banane ; Bananes ; Bananas ; Bananen ; veg ; p ; 5 ; 6 ; 0 ; 160 ; bananes ; bananes? ; compote|s[ée]ch|chips|jus|yaourt|smoothie|p[âa]te|chocolat|enrob ; bananen ; banane ; saft|chips|joghurt|milch|quetsch|brei
salade ; Salade verte ; Lettuce ; Salat ; veg ; p ; 1 ; 5 ; 0 ; 250 ; laitue ; laitue|batavia|feuille de ch[êe]ne|salade verte|iceberg|romaine ; sauce|c[ée]sar|p[âa]tes|riz|thon ; kopfsalat ; kopfsalat|eisberg|romana|blattsalat ; dressing|fertig|nudel|kartoffel
mais ; Maïs ; Sweetcorn ; Mais ; dry ; g ; 285 ; 900 ; 0 ; 0 ; maïs en boîte ; ma[ïi]s ; pop|galette|farine|huile|chips|f[ée]cule|semoule|tortilla ; mais dose ; mais\\b|zuckermais|gemüsemais ; pop|mehl|öl|chips|stärke|waffel|tortilla
beurre ; Beurre doux ; Butter ; Butter ; fresh ; g ; 250 ; 60 ; 180 ; 0 ; beurre doux ; beurre ; cacahu|cacao|karit|biscuit|sardine|sal[ée]|galette|haricot ; butter ; butter ; erdnuss|keks|milch|brot|kräuter|schmalz|käse|gemüse|croissant|shea
creme ; Crème liquide ; Cream ; Kochsahne ; fresh ; ml ; 200 ; 25 ; 0 ; 0 ; crème liquide ; cr[èe]me.*(liquide|fluide|enti[èe]re|l[ée]g[èe]re) ; coco|soja|dessert|mains|chantilly|glac|avoine ; kochsahne ; sahne|cremefine ; eis|sprüh|kuchen|torte|joghurt|hering|bonbon
fromage ; Fromage râpé ; Grated cheese ; Geriebener Käse ; fresh ; g ; 200 ; 25 ; 120 ; 0 ; emmental râpé ; r[âa]p[ée] ; carotte|coco|c[ée]leri|pain|chocolat|amande ; geriebener käse ; gerieben|streukäse|reibekäse|gratin ; kartoffel|nuss|kokos
feta ; Feta ; Feta ; Feta ; fresh ; g ; 200 ; 30 ; 0 ; 0 ; feta ; f[ée]ta|brebis.*salade ; ap[ée]ritif|tarte|pizza|salade de|olive ; feta ; feta|hirtenkäse ; creme|pizza|salat|oliven|börek
mozzarella ; Mozzarella ; Mozzarella ; Mozzarella ; fresh ; g ; 125 ; 14 ; 0 ; 0 ; mozzarella ; mozzarella ; pizza|stick|pan[ée]e|sandwich|tomate|salade|r[âa]p ; mozzarella ; mozzarella ; pizza|sticks|gerieben|tomate|salat
ricotta ; Ricotta ; Ricotta ; Ricotta ; fresh ; g ; 250 ; 14 ; 0 ; 0 ; ricotta ; ricotta ; ravioli|tortell|cannelloni|[ée]pinard|sauce|lasagne|raviole ; ricotta ; ricotta ; ravioli|tortell|spinat|sauce|cannelloni
yaourt ; Yaourt nature ; Plain yoghurt ; Naturjoghurt ; fresh ; g ; 500 ; 18 ; 0 ; 0 ; yaourt nature ; (ya?h?ourts?.*nature|nature.*ya?h?ourt) ; soja|boire|coco|sucr|fruit|vanille|v[ée]g[ée]tal ; naturjoghurt ; natur.?joghurt|joghurt.*natur|joghurt mild ; soja|frucht|vanille|erdbeer|kokos|trink|dressing|schoko
pain ; Pain complet ; Wholemeal bread ; Vollkornbrot ; bread ; g ; 500 ; 5 ; 90 ; 0 ; pain complet ; pain ; [ée]pice|surprise|poisson|viande|burger|perdu|chocolat|lait|sp[ée]culoos|d'[ée]pices|sucre ; vollkornbrot ; brot|toast ; aufstrich|aufschnitt|chips|brötchen|knäcke|mischung|zeit
buns ; Pains burger ; Burger buns ; Burgerbrötchen ; bread ; p ; 4 ; 10 ; 90 ; 0 ; pains burger ; (burger|buns?).*(pain|bri|x ?\\d)|pains?.*(burger|buns?) ; steak|sauce|poulet|v[ée]g ; burger buns ; burger.*(bun|br[öo]t)|buns ; patty|sauce|vegan
tortilla ; Tortillas de blé ; Flour tortillas ; Weizentortillas ; bread ; p ; 8 ; 60 ; 90 ; 0 ; tortillas blé ; (tortillas?|wraps?) ; chips|poulet|jambon|nacho|espagnole|sauce ; weizentortillas wraps ; (tortilla|wrap) ; chips|hähnchen|nacho|sauce|lachs
patepizza ; Pâte à pizza ; Pizza dough ; Pizzateig ; fresh ; g ; 400 ; 25 ; 60 ; 0 ; pâte à pizza ; p[âa]te.*pizza ; pr[ée]paration|sauce|farine ; pizzateig ; pizzateig ; sauce|mehl|gewürz
farine ; Farine ; Flour ; Mehl ; dry ; g ; 1000 ; 300 ; 0 ; 0 ; farine de blé ; farine ; ma[ïi]s|riz|ch[âa]taigne|sarrasin|coco|lait|biscuit ; mehl type 405 ; mehl ; mais|reis|kokos|mandel|panier|johannis
avoine ; Flocons d'avoine ; Rolled oats ; Haferflocken ; dry ; g ; 500 ; 240 ; 0 ; 0 ; flocons d'avoine ; (flocons.*avoine|avoine.*flocons) ; barre|biscuit|lait|boisson|cookie|chocolat ; haferflocken ; haferflocken ; riegel|drink|keks|schoko|instant
granola ; Granola ; Granola ; Knuspermüsli ; dry ; g ; 500 ; 200 ; 0 ; 0 ; granola céréales ; (granola|muesli) ; barre|yaourt|lu |biscuit ; knuspermüsli ; (knusper.?m[üu]sli|granola|crunchy) ; riegel|joghurt
sucre ; Sucre ; Sugar ; Zucker ; dry ; g ; 1000 ; 900 ; 0 ; 0 ; sucre en poudre ; sucre ; sans|vanill|glace|morceau|biscuit|chewing|compote|sirop|soda|bonbon ; zucker ; zucker ; vanille|puder|würfel|frei|ohne|erbsen|mais|bonbon|rübe
miel ; Miel ; Honey ; Honig ; dry ; g ; 500 ; 700 ; 0 ; 0 ; miel de fleurs ; miel ; c[ée]r[ée]ale|bonbon|nougat|moutarde|biscuit|savon|vinaigre|shamp ; blütenhonig ; honig ; senf|bonbon|nuss|melone|milch|kuchen|müsli|shampoo
huile ; Huile d'olive ; Olive oil ; Olivenöl ; dry ; ml ; 1000 ; 360 ; 0 ; 0 ; huile d'olive ; huile.*olive ; m[ée]lange|colza|tournesol|thon|sardine|spray|savon|vinaigrette|aromat|maquereau|chips ; olivenöl ; oliven[öo]l ; thunfisch|sardine|spray|seife|mischung|chips
soja ; Sauce soja ; Soy sauce ; Sojasauce ; dry ; ml ; 250 ; 500 ; 0 ; 0 ; sauce soja ; soja ; lait|yaourt|dessert|steak|huile|boisson|pousse|sucr[ée]e|prot[ée]ine|cr[èe]me ; sojasauce ; soja.?(sauce|soße|sosse) ; süß|milch|drink|joghurt
lentille ; Lentilles corail ; Red lentils ; Rote Linsen ; dry ; g ; 500 ; 540 ; 0 ; 0 ; lentilles corail ; lentilles?.*corail|corail ; soupe|chips|p[âa]tes|dahl|cuisin ; rote linsen ; rote.*linsen|linsen.*rot ; suppe|chips|nudeln|aufstrich|dal
lentilleverte ; Lentilles vertes ; Green lentils ; Tellerlinsen ; dry ; g ; 500 ; 540 ; 0 ; 0 ; lentilles vertes ; lentilles? ; corail|soupe|chips|p[âa]tes|saucisse|cuisin|salade|contact|petit sal[ée] ; tellerlinsen ; (teller|berg|grüne).*linsen|linsen ; rot|suppe|chips|nudeln|eintopf
chiche ; Pois chiches ; Chickpeas ; Kichererbsen ; dry ; g ; 400 ; 700 ; 0 ; 0 ; pois chiches ; pois chiches? ; houmous|chips|p[âa]tes|farine|couscous|falafel|grill ; kichererbsen ; kichererbsen ; hummus|chips|nudeln|mehl|falafel|snack
haricotsrouges ; Haricots rouges ; Kidney beans ; Kidneybohnen ; dry ; g ; 400 ; 700 ; 0 ; 0 ; haricots rouges ; haricots? rouges? ; chili|salade|cuisin ; kidneybohnen ; kidney ; chili|salat|mais mix
pulpe ; Tomates concassées ; Chopped tomatoes ; Gehackte Tomaten ; dry ; g ; 400 ; 700 ; 0 ; 0 ; tomates concassées ; (concass|pulpe|pel[ée]e).*|tomates?.*(concass|pulpe|pel[ée]) ; sauce bolo|pizza|orange|agrume|framboise|jus|basilic cuisin ; gehackte tomaten ; gehackt.*tomat|tomat.*(gehackt|gestückelt|stückig|geschält)|polpa ; sauce|suppe|fleisch|ketchup
coco ; Lait de coco ; Coconut milk ; Kokosmilch ; dry ; ml ; 400 ; 700 ; 0 ; 0 ; lait de coco ; lait.*coco|cr[èe]me.*coco ; corps|douche|yaourt|dessert|boisson|poudre|riz|bonbon ; kokosmilch ; kokosmilch|kokosnussmilch ; dusche|joghurt|drink|suppe|curry
olives ; Olives noires ; Black olives ; Schwarze Oliven ; dry ; g ; 160 ; 500 ; 0 ; 0 ; olives noires dénoyautées ; olives? ; huile|tapenade|cake|pain|savon|pizza|thon|farci ; schwarze oliven ; oliven ; öl|paste|brot|feta|seife
quinoa ; Quinoa ; Quinoa ; Quinoa ; dry ; g ; 400 ; 540 ; 0 ; 0 ; quinoa ; quinoa ; cuisin|chips|galette|micro|salade|boulgour cuisin|barre ; quinoa ; quinoa ; chips|fertig|salat|riegel|bratling
semoule ; Semoule ; Couscous ; Couscous ; dry ; g ; 500 ; 400 ; 0 ; 0 ; semoule couscous ; (semoule|couscous) ; lait|dessert|poulet|merguez|cuisin|l[ée]gumes|caramel|ma[ïi]s ; couscous ; couscous ; salat|fertig|gemüse|mix
curry ; Curry en poudre ; Curry powder ; Currypulver ; dry ; g ; 40 ; 500 ; 0 ; 0 ; curry poudre ; curry ; sauce|poulet|riz|chips|nouilles|p[âa]te|soupe|cuisin ; currypulver ; curry ; sauce|wurst|ketchup|paste|reis|huhn|suppe
epices ; Cumin et paprika ; Cumin and paprika ; Kreuzkümmel und Paprika ; dry ; g ; 40 ; 500 ; 0 ; 0 ; paprika moulu ; (paprika|cumin) ; chips|sauce|houmous|poulet|fromage ; paprikapulver ; (paprika.?(pulver|edel)|kreuzkümmel) ; chips|sauce|wurst|käse
eau ; Eau (pack) ; Water (pack) ; Wasser (Kasten) ; drink ; ml ; 9000 ; 365 ; 0 ; 0 ; eau de source 6x1,5l ; \\beau\\b.*(source|min[ée]rale)|cristaline|evian|volvic|vittel|hépar|contrex ; gaz|p[ée]till|aromatis|toilette|javel|parfum|citron|fraise|micellaire ; stilles mineralwasser ; mineralwasser.*still|still.*mineralwasser|volvic|evian ; sprudel|medium|classic|zitrone|aroma
eaugaz ; Eau gazeuse ; Sparkling water ; Sprudelwasser ; drink ; ml ; 6000 ; 365 ; 0 ; 0 ; eau gazeuse 6x1l ; eau.*(gaz|p[ée]till)|perrier|badoit|san pellegrino ; aromatis|citron|fraise|menthe ; mineralwasser classic ; mineralwasser.*(classic|medium|sprudel)|sprudel ; still|zitrone|aroma
jus ; Jus de fruits ; Fruit juice ; Fruchtsaft ; drink ; ml ; 1000 ; 180 ; 0 ; 0 ; jus d'orange ; jus.*(orange|pomme|multi|raisin) ; sirop|citron|concentr|viande ; orangensaft ; (orangen|apfel|multivitamin|trauben)saft ; konzentrat|sirup|schorle
cafe ; Café ; Coffee ; Kaffee ; drink ; g ; 250 ; 365 ; 0 ; 0 ; café moulu ; caf[ée] ; filtre [àa]|glac[ée]|cr[èe]me|yaourt|dessert|capsule|dosette|tasse|machine|lait ; kaffee gemahlen ; kaffee ; pads|kapsel|eis|weißer|creamer|filter|maschine
the ; Thé ; Tea ; Tee ; drink ; p ; 25 ; 720 ; 0 ; 2 ; thé vert sachets ; (^| )th[ée]s?( |$) ; glac[ée]|biscuit|gel|p[ée]ch[ée] ; tee beutel ; tee\\b ; eistee|maschine|gebäck
bouillon ; Bouillon cube ; Stock cubes ; Brühwürfel ; dry ; p ; 8 ; 500 ; 0 ; 10 ; bouillon cube légumes ; bouillon|cube ; glace|b[ée]b[ée]|soupe|vermicelle|jeu ; gemüsebrühe würfel ; brühe|bouillon|brühwürfel ; suppe|glas|babys
lessive ; Lessive ; Laundry detergent ; Waschmittel ; maison ; p ; 1 ; 45 ; 0 ; 0 ; lessive ; lessive ; anti-?d[ée]coloration|lingette|vaisselle ; waschmittel ; waschmittel ; maschinenreiniger|spül
vaisselle ; Liquide vaisselle ; Washing-up liquid ; Spülmittel ; maison ; p ; 1 ; 40 ; 0 ; 0 ; liquide vaisselle ; vaisselle ; tablette|gants|panier|torchon|sel|rin[çc]age ; spülmittel ; sp[üu]lmittel ; tabs|maschine|bürste
tablettes ; Tablettes lave-vaisselle ; Dishwasher tablets ; Spülmaschinentabs ; maison ; p ; 1 ; 45 ; 0 ; 0 ; tablettes lave-vaisselle ; tablettes?.*vaisselle|vaisselle.*(tablette|capsule) ; sel|rin[çc]age|nettoyant ; spülmaschinentabs ; tabs ; reiniger|salz|wc
papiertoilette ; Papier toilette ; Toilet paper ; Toilettenpapier ; maison ; p ; 1 ; 30 ; 0 ; 0 ; papier toilette ; papier (toilette|hygi[ée]nique) ; humide|d[ée]rouleur ; toilettenpapier ; toilettenpapier ; feucht|halter
essuietout ; Essuie-tout ; Kitchen roll ; Küchenrolle ; maison ; p ; 1 ; 30 ; 0 ; 0 ; essuie-tout ; essuie.?tout ; support|microfibre ; küchenrolle ; k[üu]chen(rolle|tücher) ; halter
sacs ; Sacs poubelle ; Bin bags ; Müllbeutel ; maison ; p ; 1 ; 50 ; 0 ; 0 ; sacs poubelle 30l ; sacs?.*(poubelle|ordures) ; cong[ée]lation|papier ; müllbeutel ; müllbeutel ; gefrier|papier
eponges ; Éponges ; Sponges ; Schwämme ; maison ; p ; 1 ; 45 ; 0 ; 0 ; éponges ; [ée]ponges? ; maquillage|corps|b[ée]b[ée] ; spülschwamm ; schw[äa]mm|topfreiniger ; make|baby
nettoyant ; Nettoyant multi-usage ; All-purpose cleaner ; Allzweckreiniger ; maison ; p ; 1 ; 60 ; 0 ; 0 ; nettoyant multi-usages ; (nettoyant|multi.?usages?) ; visage|intime|mains|lunettes|machine ; allzweckreiniger ; reiniger ; maschine|gesicht|wc|rohr
savon ; Savon mains ; Hand soap ; Handseife ; maison ; p ; 1 ; 40 ; 0 ; 0 ; savon liquide mains ; savon|gel lavant ; noir|marseille copeaux|vaisselle ; handseife ; seife ; kern|spender
gel ; Gel douche ; Shower gel ; Duschgel ; maison ; p ; 1 ; 30 ; 0 ; 0 ; gel douche ; (gel douche|douche) ; rideau|tapis|nettoyant ; duschgel ; dusch(gel|e) ; vorhang|matte|reiniger
shampoing ; Shampoing ; Shampoo ; Shampoo ; maison ; p ; 1 ; 45 ; 0 ; 0 ; shampoing ; shamp ; sec|chien|b[ée]b[ée]|tapis ; shampoo ; shampoo ; trocken|hund|baby|teppich
dentifrice ; Dentifrice ; Toothpaste ; Zahnpasta ; maison ; p ; 1 ; 45 ; 0 ; 0 ; dentifrice ; dentifrice ; enfant|b[ée]b[ée]|chien ; zahnpasta ; zahn(pasta|creme) ; kinder|junior|hund
`;
export const RAYONS = ['veg', 'meat', 'fresh', 'frozen', 'bread', 'dry', 'drink', 'maison', 'other'];
export const ING = Object.fromEntries(TABLE.trim().split('\n').map(l => {
  const c = l.split(' ; ').map(x => x.trim());
  if (c.length !== 16) throw new Error(`Ligne d'ingrédient mal formée : ${l.slice(0, 60)} (${c.length} colonnes)`);
  const r = (q, oui, non) => ({ q, oui: new RegExp(oui, 'i'), non: new RegExp(non, 'i') });
  return [c[0], { n: c.slice(1, 4), rayon: c[4], u: c[5], paquet: +c[6], garde: +c[7], gel: +c[8], pp: +c[9], FR: r(...c.slice(10, 13)), DE: r(...c.slice(13, 16)) }];
}));
/** Ingrédient du catalogue ou créé par le couple. `Object.hasOwn` : une clé comme « constructor » ne doit rien trouver. */
export const ingredient = (E, id) => Object.hasOwn(ING, id) ? ING[id] : Object.hasOwn(E.ings || {}, id) ? E.ings[id] : null;
/* En français le premier nom dit ce qu'est le produit : « nectar de banane » n'est pas une banane. */
const PREPARATION = /(nectar|boudin|pommes? de terre|colza|merguez|gourde|\bgel\b|tortilla|po[êe]l[ée]e|bouillon|nouilles|\bjus|shamp|savon|taboul|pur[ée]e|sauce|soupe|velout|compote|yaourt|glace|sorbet|biscuit|g[âa]teau|chips|tarte|quiche|pizza|salade|sandwich|confiture|cr[èe]me|huile|beurre|pain|galette|saucisse|rillette|terrine|mousse|dessert|sirop|bonbon|chocolat|cake|pr[ée]paration|c[ée]r[ée]ales|croquette|p[âa]t[ée]e?s?|wrap|lasagne|ravioli|gratin|suppe|so(ß|ss)e|saft|joghurt|aufstrich|riegel|duschgel)/i;
/* En allemand le plat se cache n'importe où dans le libellé : ces mots l'excluent toujours. */
const PLAT_DE = /(fruchtfleisch|st[üu]cken\b|ganz \d|passata|s[äa]fte?\b|raps|sonnenblumen|toasty|gebacken|express|familia|streichfett|filetst[üu]cke|futter|katze|hund|frischk[äa]se|aufstrich|eingelegt|gew[üu]rzgurk|silberzwiebel|gris+ot+i|cracker|sp[äa]tzle|granulier|gerebelt|st[üu]ckig|passiert|herzogin|fried|paniert|knusper|mariniert|suppe|so(ß|ss)e|\bsauce|dressing|salat\b|pizza|chips|riegel|kuchen|likör|baby|brei\b|\d+\.? ?monat|smoothie|eintopf|fertig|pfanne|r[öo]st|kroketten|gnocchi|w[üu]rst|salami|pesto|dip\b)/i;
/** Le libellé désigne-t-il cet ingrédient ? Rend la longueur reconnue, 0 sinon. */
export function conforme(libelle, g, pays) {
  const r = g[pays], m = r && libelle.match(r.oui); if (!m || r.non.test(libelle)) return 0;
  const avant = libelle.slice(0, m.index).match(PREPARATION); if (avant && !g.n.join(' ').toLowerCase().includes(avant[0].toLowerCase())) return 0;
  if (pays === 'DE') { const plat = libelle.match(PLAT_DE); if (plat && !`${g.n[2]} ${r.q} ${r.oui.source}`.toLowerCase().includes(plat[0].toLowerCase())) return 0; if (['veg', 'fresh'].includes(g.rayon) && libelle.slice(0, m.index).includes(',')) return 0; }
  /* Fruits et légumes frais : le nom vient en tête, sinon c'est un plat ou un parfum (« coupelle pomme banane »). */
  if (g.rayon === 'veg' && pays === 'FR' && !/^[\W\d]*((filet|lot|botte|barquette|sachet|vrac|bio|gros(se)?s?|petite?s?|mini|jeunes?|x\d+|de|d'|kg|\d+)[\W\d]*)*$/i.test(libelle.slice(0, m.index))) return 0;
  return m[0].length;
}
/** Reconnaît un ingrédient dans un libellé (ticket, code-barres). Le motif le plus long gagne : « lait de coco » avant « lait ». */
export function reconnaitre(libelle, pays = 'FR') {
  const s = String(libelle).slice(0, 160); let best = null, long = 0;
  for (const [id, g] of Object.entries(ING)) { const n = conforme(s, g, pays); if (n > long) { best = id; long = n; } }
  return best;
}
