// Extract only from the server-rendered edition. Never read student answers from the iframe.
export function mockSheet(html:string,number:number,teacher:boolean){
 const id=number-1
 const start=html.indexOf('<section id="u'+id+'">')
 const end=html.indexOf('</section>',start)
 const nav=html.indexOf('<nav>')
 const linkStart=html.indexOf('<a href="#u'+id+'">',nav)
 const linkEnd=html.indexOf('</a>',linkStart)
 if(!Number.isSafeInteger(number)||number<1||nav<0||linkStart<nav||linkEnd<linkStart||linkEnd>start||start<0||end<start)throw Error('mock_form_bounds')
 const body=html.slice(start,end+10)
 const count=(s:string)=>body.split(s).length-1
 if(count('<section')!==1||count('<article>')!==45||count('<audio ')!==17||
    count('답안·관찰 예')!==(teacher?45:0)||count('낭독 대본')!==(teacher?17:0)||count('<aside>')!==(teacher?46:1)||count('<textarea ')!==(teacher?0:45))throw Error('mock_form_content')
 return html.slice(0,nav).replace('</title>',' · '+number+'회</title>')+'<nav>'+html.slice(linkStart,linkEnd+4)+'</nav>'+body+'</body></html>'
}
