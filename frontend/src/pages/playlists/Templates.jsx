import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

const API = "http://localhost:3001/api"

export default function Templates(){

const navigate = useNavigate()
const [templates,setTemplates] = useState([])
const [loading,setLoading] = useState(true)

useEffect(()=>{

fetch(`${API}/templates`)
.then(r=>r.json())
.then(data=>{
setTemplates(data)
setLoading(false)
})

},[])

if(loading){
return <div>Carregando...</div>
}

return(

<div style={{padding:"30px"}}>

<h1>Templates</h1>

<button
onClick={()=>navigate("/templates/novo")}
style={{marginBottom:"20px"}}
>
Novo Template
</button>

<table border="1" cellPadding="10">

<thead>
<tr>
<th>ID</th>
<th>Nome</th>
<th>Status</th>
<th>Versão</th>
<th>Ações</th>
</tr>
</thead>

<tbody>

{templates.map(t=>(

<tr key={t.id}>

<td>{t.id}</td>

<td>{t.nome}</td>

<td>{t.status}</td>

<td>{t.versao_atual}</td>

<td>

<button
onClick={()=>navigate(`/templates/${t.id}`)}
>
Editar
</button>

</td>

</tr>

))}

</tbody>

</table>

</div>

)

}