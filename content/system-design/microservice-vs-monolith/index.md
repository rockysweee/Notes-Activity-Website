---
title: Microservice vs Monolith
status: Learning
lastPracticed: '2026-12-28'
summary: 'Architecture notes, diagrams, and code links.'
resources: []
githubUrl: ''
order: 2
---
<p></p><p style="text-align: left;">ok. So I am learning System Design from a Udemy Course called Rocking System Design.&nbsp;</p><p style="text-align: left;">And this is the notes for first lecture. Microservice vs Monolith: What &amp; Why.&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">What is Monolith?&nbsp;</p><p style="text-align: left;">A single tiered software application in which the user interface and data access code are combined into a single program from a single platform.&nbsp;</p><p style="text-align: left;">&nbsp;&nbsp;</p><p style="text-align: left;">Example: One java spring boot application packaged as a JAR, One Nodejs application, A legacy COBOL application that handles several business functions.&nbsp;&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">Monolith is not the bad guy!&nbsp;&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">It is very simple and often the choice for small projects&nbsp;</p><p style="text-align: left;">Pros:&nbsp;&nbsp;</p><p style="text-align: left;">1. It is simple&nbsp;</p><p style="text-align: left;">2. No over engineering&nbsp;</p><p style="text-align: left;">3. Single code base&nbsp;</p><p style="text-align: left;">4. Resource efficient at small scale&nbsp;</p><p style="text-align: left;">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</p><p style="text-align: left;">Cons:&nbsp;</p><p style="text-align: left;">1. Modularity is hard to enforce as app grows --&gt; Each and every function will be more tightly coupled with each other.&nbsp;</p><p style="text-align: left;">2. Scaling is a challenge --&gt; Some part of application may face more traffic then other. But as it is monolith entire thing will have to scaled. Not just that one component&nbsp;</p><p style="text-align: left;">3. All or nothing deployment --&gt; Entire JAR files goes through means all functionality is deployed or nothing is deployed.&nbsp;</p><p style="text-align: left;">4. Long release cycles --&gt; Even change in one function will cause us to test entire application. Hence longer to release after every update.&nbsp;</p><p style="text-align: left;">5. Slow to react to customer demand --&gt; All the above reason will lead to slow reaction towards costumer demand&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">Common Misconception&nbsp;</p><p style="text-align: left;">Can we use APIs with Monolith?&nbsp;</p><p style="text-align: left;">Yes Absolutely&nbsp;</p><p style="text-align: left;">APIs does NOT equal microservices. APIs has nothing to do with monolith or microservice.&nbsp;&nbsp;</p><img src="/uploads/1798452702158-pasted.png" alt="store/get 
Monolith 
store/post 
API 
Gateway/Load 
Entry function check the 
Database 
balancer 
url/path and executes logic 
store/delete 
accordingly " data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Our monolith can be fronted with a API Gateway/ Load Balancer. And when different URL or paths hit this API Gateway/Load Balancer they could forward all these calls to same monolith, and this monolith will have a entry function which will check the URL and invoke different functions and execute the logic accordingly.&nbsp;&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">Issues with scaling in Monolith&nbsp;</p><img src="/uploads/1798452702153-pasted.png" alt="store/get 
store/post 
API 
Monolith 
Gateway/Load 
(Running on VM) 
Database 
balancer 
store/delete 
CPU 
Amazon EC2 
(M5.12xlarge) " data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Let us assume our monolith is running on a VM (virtual machine).&nbsp; And since we are running a huge executable on one machine we will need a large EC2 instance.&nbsp;&nbsp;</p><p style="text-align: left;">Now we have three endpoints exposed store/get (to get product info), store/post (to add product), store/delete (to delete a product).&nbsp;&nbsp;</p><p style="text-align: left;">&nbsp;</p><img src="/uploads/1798452702157-pasted.png" alt="store/get 
store/post 
API 
Monolith 
Gateway/Load 
(Running on VM) 
Database 
balancer 
store/delete 
CPU 
Amazon EC2 
(M5.12xlarge) " data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Now let us assume that traffic for store/get endpoint increases. So the CPU usage is increased to threshold limit.&nbsp;</p><p style="text-align: left;">&nbsp;</p><img src="/uploads/1798452702161-pasted.png" alt="store/get 
Monolith 
store/post 
API 
Gateway/Load 
(Running on VM) 
balancer 
Database 
store/delete 
Amazon EC2 
Amazon EC2 
(M5.12xlarge) 
(M5.12xlarge) " data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Now if you have auto scaling group set for this VM and the threshold for larger scaling configuration exceeds then you would have to scale the entire monolith instead of just scaling the store/get component.&nbsp;</p><p style="text-align: left;">Because you cannot pick apart different components to run on different EC2s in the monolith approach.&nbsp;</p><p style="text-align: left;">&nbsp;</p><img src="/uploads/1798452702163-pasted.png" alt="store/get 
Monolith 
store/post 
API 
Gateway/Load 
(Running on VM) 
Database 
balancer 
store/delete 
CPU 
CPU 
I 
Amazon EC2 
Amazon EC2 
(M5.12xlarge) 
(M5.12xlarge) " data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Now what we are seeing here is that the traffic is divided into both the VMs and there is low consumption of both the EC2s. So despite paying full rent to amazon for these both EC2s we are able to just utilize part of it. Hence we end up paying more then we use.&nbsp;&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">How will this look in Microservice approach?&nbsp;</p><img src="/uploads/1798452702166-pasted.png" data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Our three components store/get, store/post, store/delete will now have different codebases. And they will be running on different VMs. And according to the type of API/backend you can control&nbsp;</p><p style="text-align: left;">the size of memory and CPU of the EC2 instance.&nbsp;</p><p style="text-align: left;">&nbsp;</p><img src="/uploads/1798452702172-pasted.png" data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Now you might think that each backend will need to have a different database. But in real life scenario it is difficult to break big databases into different multiple databases. So microservice is not&nbsp;a all or nothing approach. In real world you fulfill some characteristics of microservices that makes your business agile and makes your life easier. It doesn't need to check all the boxes.&nbsp;</p><p style="text-align: left;">&nbsp;</p><img src="/uploads/1798452702176-pasted.png" data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Let's just stick to multiple backends using one database. Assume that store/get endpoint's traffic increases then other two endpoints. So now instead of scaling all the backends we just have to scale&nbsp;store/get endpoint.&nbsp;</p><p style="text-align: left;">&nbsp;&nbsp;</p><p style="text-align: left;">NOTE: If you are using one database for multiple microservice you do need to keep in mind as the microservices scale, the database should be able to handle the increased connections. There are a lot&nbsp;of techniques to optimize the reading from the database, such as you can use re replica caching, etc..&nbsp;</p><p style="text-align: left;">&nbsp;</p><img src="/uploads/1798452702168-pasted.png" data-align="left" style="width: 480px; height: auto;"><p style="text-align: left;">Another advantage of using microservices is since all these back ends are independent of each other and could be maintained by different teams. These microservices can be written in different programming languages. There is a fancy name for this feature. We call it polyglot.&nbsp;&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">Characteristic of Microservice Architecture&nbsp;</p><p style="text-align: left;">1. Independence --&gt; Each microservice is independent of each other&nbsp;</p><p style="text-align: left;">2. Scaling --&gt; Each can be scaled independently&nbsp;</p><p style="text-align: left;">3. Governance --&gt; Different governance rules and security rules can be applied to each microservice&nbsp;</p><p style="text-align: left;">4. Deployment --&gt; Deployment them independently. Devops work gets faster and simpler as it is not all or nothing approach&nbsp;</p><p style="text-align: left;">5. Testing --&gt; Each can be tested independently&nbsp;</p><p style="text-align: left;">6. Functionality&nbsp;</p><p style="text-align: left;">&nbsp;&nbsp;</p><p style="text-align: left;">Important: It is not required to follow every characteristics.&nbsp;</p><p style="text-align: left;">&nbsp;</p><p style="text-align: left;">&nbsp;</p><p>

</p><p></p>
