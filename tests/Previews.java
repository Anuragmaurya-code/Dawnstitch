import java.awt.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import java.io.File;

/** Draw the four static Android launcher previews at build time. */
class Previews {
    static Graphics2D g;
    static int white=0xfafafa,grey=0xbdbdbd,mint=0x7cd8a2,ink=0x171717;
    static void box(int x,int y,int w,int h,int r,int c){
        g.setColor(new Color(c));g.fillRoundRect(x,y,w,h,r,r);
    }
    static void label(String s,int x,int y,int size,int c){
        g.setColor(new Color(c));g.setFont(new Font("SansSerif",Font.PLAIN,size));g.drawString(s,x,y);
    }
    static void check(int x,int y,int c){
        box(x,y,34,34,13,c);
        g.setColor(new Color(ink));g.setStroke(new BasicStroke(2));
        g.drawLine(x+9,y+16,x+15,y+22);g.drawLine(x+15,y+22,x+25,y+12);
    }
    public static void main(String[] args) throws Exception{
        File out=new File(args[0],"drawable-nodpi");out.mkdirs();
        BufferedImage preview=new BufferedImage(360,640,BufferedImage.TYPE_INT_ARGB);
        g=preview.createGraphics();g.scale(2,2);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
        box(0,0,180,320,34,0x2b2c40);
        label("Tue 22",14,28,15,white);box(137,8,30,30,30,0xbdc6ff);label("+",144,31,22,ink);
        for(int i=0;i<2;i++){
            int y=48+i*151;
            if(i==1)label("Wed, 23 Dec",14,y-13,14,white);
            box(9,y,162,30,18,0xacc4ff);label("○  Morning walk",19,y+20,13,ink);
            box(9,y+34,162,30,18,0xbba6ef);label("○  Study",19,y+54,13,ink);
            box(9,y+68,162,45,18,0x99dcbd);label("○  Reading",19,y+87,13,ink);
            label("8:00 – 8:30 pm",35,y+103,11,ink);
        }
        g.dispose();ImageIO.write(preview,"png",new File(out,"schedule_preview.png"));
        BufferedImage dash=new BufferedImage(600,560,BufferedImage.TYPE_INT_ARGB);
        g=dash.createGraphics();g.scale(2,2);g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
        box(0,0,300,280,35,0x2b2c40);label("Today    2/4 done",18,27,15,white);
        box(18,39,264,5,5,0x414455);box(18,39,132,5,5,mint);
        label("Needs attention",18,69,13,white);box(14,79,272,36,16,0xae303f);label("○   Laundry",25,102,14,white);
        label("Habits",18,141,13,white);box(14,151,272,50,16,mint);label("○   Read    3 / 7",25,172,14,ink);
        box(24,182,243,5,5,0x63ae8e);box(24,182,104,5,5,ink);label("This week",18,225,13,white);
        box(14,234,272,34,16,0xb4caff);label("○   Project review",25,255,14,ink);
        g.dispose();ImageIO.write(dash,"png",new File(out,"dashboard_preview.png"));
        String[] files={"habits",null,"progress","history"};
        String[] heads={"All habits","","Habit progress","Habit card"};
        String[] names={"Read","Go for a walk","Study","Wind down"};
        int[] colors={mint,0x89baff,0xc8a3fc,0xffa982};
        for(int type:new int[]{0,2,3}){
            int height=new int[]{148,244,148,155}[type];
            BufferedImage img=new BufferedImage(640,2*height,BufferedImage.TYPE_INT_ARGB);
            g=img.createGraphics();g.scale(2,2);g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
            box(0,0,320,height,36,ink);{label(heads[type],16,24,14,mint);label("Next  ›",255,24,13,grey);}
            int count=1;
            for(int i=0;i<count;i++){
                int c=colors[i],y=35+i*108;
                box(9,y,302,type==3?114:100,18,0x242427);
                label(names[i],20,y+21,15,white);
                label(type==2?"Week total   84 pages":"Streak   "+(14-i*3)+" days",20,y+37,11,grey);
                if(type==2){label("−",222,y+28,21,0xf78d81);label("+ 1",262,y+28,18,mint);}
                else if(i!=1)check(263,y+6,c);else box(263,y+6,34,34,12,0x454547);
                if(type==3)for(int d=0;d<147;d++)box(65+d/7*9,y+45+d%7*9,8,8,3,(d*13%17)<11?c:0x404043);
                if(type==0||type==2)for(int d=0;d<7;d++){
                    int x=20+d*40;
                    label(new String[]{"M","Tu","W","Th","F","Sa","Su"}[d],x+9,y+60,10,grey);
                    boolean hit=(d+i)%4!=0;
                    box(x+3,y+65,26,26,12,hit?c:0x3e3e40);
                    if(hit)label(type==2?""+(10+d*2):"✓",x+8,y+83,13,ink);
                }
            }
            g.dispose();ImageIO.write(img,"png",new File(out,files[type]+".png"));
        }
    }
}
